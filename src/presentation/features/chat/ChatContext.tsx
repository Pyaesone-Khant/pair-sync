import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Pair } from '@/domain/pairing/pair';
import { SendMessageUseCase } from '@/application/use-cases/send-message.usecase';
import { getDatabaseClient } from '@/infrastructure/database/database-client';
import { getSignalingChannel } from '@/infrastructure/network/supabase-signaling-channel';
import { useInitiateCall } from '@/presentation/hooks/useInitiateCall';
import { ChatMessageItem, useChatStore } from '@/presentation/stores/chat-store';
import { useLocationStore } from '@/presentation/stores/location-store';
import { usePairStore } from '@/presentation/stores/pair-store';
import {
  dispatchChatMessage,
  dispatchLocationPing,
  MessageSendExecutor,
} from '@/presentation/features/chat/chat-sender';
import { useChatKeyboardClearance } from '@/presentation/features/chat/useChatKeyboardClearance';

/**
 * Derived read-only Chat screen state consumed by header and message thread components.
 */
export interface ChatViewState {
  activePair: Pair | null;
  isPaired: boolean;
  messages: ChatMessageItem[];
  hasMessages: boolean;
  partnerDisplayName: string;
  partnerAvatarUrl: string | null | undefined;
  partnerInitials: string;
  composerBottomPadding: number;
}

/**
 * Stable actions exposed to Chat header, thread, and empty state components.
 */
export interface ChatViewActions {
  shareLocationPing: () => Promise<void>;
  initiateVoiceCall: () => void;
  initiateVideoCall: () => void;
  openPairing: () => void;
  scrollToEnd: () => void;
}

/**
 * Imperative and layout metadata references owned by the Chat feature.
 */
export interface ChatViewMeta {
  flatListRef: React.RefObject<FlatList<ChatMessageItem> | null>;
  bottomInset: number;
}

/**
 * Main context contract for {@link useChatView} (isolated from keystroke state).
 */
export interface ChatContextValue {
  state: ChatViewState;
  actions: ChatViewActions;
  meta: ChatViewMeta;
}

/**
 * Dedicated fast-changing composer input contract preventing header/thread re-renders while typing.
 */
export interface ChatComposerContextValue {
  inputText: string;
  canSend: boolean;
  setInputText: (value: string) => void;
  submitMessage: () => Promise<void>;
}

const ChatContext = createContext<ChatContextValue | null>(null);
const ChatComposerContext = createContext<ChatComposerContextValue | null>(null);

interface ChatComposerStateProviderProps {
  children: React.ReactNode;
  isPaired: boolean;
  sendUseCaseRef: React.RefObject<MessageSendExecutor | null>;
  signalingChannel: ReturnType<typeof getSignalingChannel>;
}

function ChatComposerStateProvider({
  children,
  isPaired,
  sendUseCaseRef,
  signalingChannel,
}: ChatComposerStateProviderProps) {
  const [inputText, setInputText] = useState('');
  const inputTextRef = useRef(inputText);
  inputTextRef.current = inputText;

  const submitMessage = useCallback(async (): Promise<void> => {
    const draft = inputTextRef.current.trim();
    const pair = usePairStore.getState().activePair;
    if (!draft || !pair) return;

    setInputText('');

    const { messageRepo } = getDatabaseClient().getRepositories();
    const chatState = useChatStore.getState();

    await dispatchChatMessage({
      text: draft,
      activePair: pair,
      nextSequenceNumber: chatState.messages.length + 1,
      sendUseCase: sendUseCaseRef.current,
      messageRepo,
      signalingPort: signalingChannel,
      addOutgoingMessage: chatState.addOutgoingMessage,
    });
  }, [sendUseCaseRef, signalingChannel]);

  const canSend = isPaired && inputText.trim().length > 0;

  const composerValue = useMemo<ChatComposerContextValue>(
    () => ({
      inputText,
      canSend,
      setInputText,
      submitMessage,
    }),
    [inputText, canSend, submitMessage]
  );

  return <ChatComposerContext value={composerValue}>{children}</ChatComposerContext>;
}

/**
 * Coordinates Chat thread hydration, focus read-ACK sync, Double Ratchet send orchestration,
 * platform keyboard clearance, WebRTC quick calls, and isolated composer text state.
 */
export function ChatViewProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList<ChatMessageItem> | null>(null);
  const sendUseCaseRef = useRef<MessageSendExecutor | null>(null);

  const [signalingChannel] = useState(() => getSignalingChannel());

  const activePair = usePairStore((state) => state.activePair);
  const loadPair = usePairStore((state) => state.loadPair);
  const messages = useChatStore((state) => state.messages);
  const { initiateAudioCall, initiateVideoCall } = useInitiateCall(signalingChannel);

  const scrollToEnd = useCallback(() => {
    flatListRef.current?.scrollToEnd({ animated: true });
  }, []);

  const { composerBottomPadding } = useChatKeyboardClearance({
    bottomInset: insets.bottom,
    onKeyboardShow: scrollToEnd,
  });

  // Mark messages read and broadcast focus presence while tab is focused.
  useFocusEffect(
    useCallback(() => {
      loadPair();
      useChatStore.getState().init();
      useChatStore.getState().setChatFocused(true);

      return () => {
        useChatStore.getState().setChatFocused(false);
      };
    }, [loadPair])
  );

  // Maintain active SendMessageUseCase instance matching the bonded Partner.
  useEffect(() => {
    if (activePair) {
      const { pairRepo, messageRepo } = getDatabaseClient().getRepositories();
      sendUseCaseRef.current = new SendMessageUseCase(pairRepo, messageRepo, signalingChannel);
    } else {
      sendUseCaseRef.current = null;
    }
  }, [activePair, signalingChannel]);

  // Auto-scroll when message count grows.
  useEffect(() => {
    if (messages.length === 0) return;
    const timer = setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 150);
    return () => clearTimeout(timer);
  }, [messages.length]);

  const shareLocationPing = useCallback(async (): Promise<void> => {
    const pair = usePairStore.getState().activePair;
    if (!pair) return;

    try {
      const coordinate = useLocationStore.getState().myTelemetry.coordinate;
      const { messageRepo } = getDatabaseClient().getRepositories();
      const chatState = useChatStore.getState();

      await dispatchLocationPing({
        coordinate,
        activePair: pair,
        nextSequenceNumber: chatState.messages.length + 1,
        sendUseCase: sendUseCaseRef.current,
        messageRepo,
        signalingPort: signalingChannel,
        addOutgoingMessage: chatState.addOutgoingMessage,
      });
    } catch (err) {
      console.warn('[ChatScreen] Failed to broadcast location ping:', err);
    }
  }, [signalingChannel]);

  const initiateVoiceCallAction = useCallback(() => {
    initiateAudioCall();
  }, [initiateAudioCall]);

  const initiateVideoCallAction = useCallback(() => {
    initiateVideoCall();
  }, [initiateVideoCall]);

  const openPairing = useCallback(() => {
    router.push('/pair');
  }, [router]);

  const isPaired = Boolean(activePair);

  const viewValue = useMemo<ChatContextValue>(
    () => ({
      state: {
        activePair,
        isPaired,
        messages,
        hasMessages: messages.length > 0,
        partnerDisplayName: activePair?.peerName || 'Partner',
        partnerAvatarUrl: activePair?.peerAvatarUrl,
        partnerInitials: activePair ? activePair.getPeerInitials() : 'P',
        composerBottomPadding,
      },
      actions: {
        shareLocationPing,
        initiateVoiceCall: initiateVoiceCallAction,
        initiateVideoCall: initiateVideoCallAction,
        openPairing,
        scrollToEnd,
      },
      meta: {
        flatListRef,
        bottomInset: insets.bottom,
      },
    }),
    [
      activePair,
      isPaired,
      messages,
      composerBottomPadding,
      shareLocationPing,
      initiateVoiceCallAction,
      initiateVideoCallAction,
      openPairing,
      scrollToEnd,
      insets.bottom,
    ]
  );

  return (
    <ChatContext value={viewValue}>
      <ChatComposerStateProvider
        isPaired={isPaired}
        sendUseCaseRef={sendUseCaseRef}
        signalingChannel={signalingChannel}>
        {children}
      </ChatComposerStateProvider>
    </ChatContext>
  );
}

/**
 * Reads derived Chat view state, actions, and layout metadata from the nearest {@link ChatViewProvider}.
 */
export function useChatView(): ChatContextValue {
  const context = use(ChatContext);
  if (!context) {
    throw new Error('useChatView must be used within a ChatView.Provider');
  }
  return context;
}

/**
 * Reads isolated composer draft state (`inputText`, `canSend`, `submitMessage`) so typing
 * does not trigger message thread or header re-renders.
 */
export function useChatComposer(): ChatComposerContextValue {
  const context = use(ChatComposerContext);
  if (!context) {
    throw new Error('useChatComposer must be used within a ChatView.Provider');
  }
  return context;
}
