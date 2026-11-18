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
import type { LocationSharePayload } from '@/domain/messaging/location-share';
import { resolveCurrentLocationShare } from '@/application/services/location-share-resolver';
import { SendMessageUseCase } from '@/application/use-cases/send-message.usecase';
import { getDatabaseClient } from '@/infrastructure/database/database-client';
import { ExpoLocationSnapshotGateway } from '@/infrastructure/location/expo-location-gateway';
import { getSignalingChannel } from '@/infrastructure/network/supabase-signaling-channel';
import { useInitiateCall } from '@/presentation/hooks/useInitiateCall';
import { ChatMessageItem, useChatStore } from '@/presentation/stores/chat-store';
import { useLocationStore } from '@/presentation/stores/location-store';
import { usePairStore } from '@/presentation/stores/pair-store';
import {
  dispatchChatMessage,
  dispatchLocationShare,
  MessageSendExecutor,
} from '@/presentation/features/chat/chat-sender';
import {
  decideAutoScroll,
  isScrollNearBottom,
  type ScrollViewportMetrics,
} from '@/presentation/features/chat/chat-scroll';
import { openInExternalMaps } from '@/presentation/features/chat/location-navigation';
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
  locationShareSheetVisible: boolean;
  locationDraft: LocationSharePayload | null;
  locationDraftLoading: boolean;
  locationDraftError: string | null;
  locationSending: boolean;
  selectedLocationCard: LocationSharePayload | null;
}

/**
 * Stable actions exposed to Chat header, thread, location card modals, and empty state components.
 */
export interface ChatViewActions {
  openLocationShareSheet: () => Promise<void>;
  closeLocationShareSheet: () => void;
  refreshLocationDraft: () => Promise<void>;
  confirmLocationShare: (note?: string) => Promise<void>;
  openLocationCardActions: (location: LocationSharePayload) => void;
  closeLocationCardActions: () => void;
  viewLocationOnRadar: () => void;
  openLocationInExternalMaps: () => Promise<void>;
  initiateVoiceCall: () => void;
  initiateVideoCall: () => void;
  openPairing: () => void;
  scrollToEnd: () => void;
  handleThreadScroll: (metrics: ScrollViewportMetrics) => void;
  handleThreadScrollBeginDrag: () => void;
  handleThreadContentSizeChange: () => void;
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
  const [locationGateway] = useState(() => new ExpoLocationSnapshotGateway());

  const [locationShareSheetVisible, setLocationShareSheetVisible] = useState(false);
  const [locationDraft, setLocationDraft] = useState<LocationSharePayload | null>(null);
  const [locationDraftLoading, setLocationDraftLoading] = useState(false);
  const [locationDraftError, setLocationDraftError] = useState<string | null>(null);
  const [locationSending, setLocationSending] = useState(false);
  const [selectedLocationCard, setSelectedLocationCard] =
    useState<LocationSharePayload | null>(null);
  const draftRequestIdRef = useRef(0);

  const activePair = usePairStore((state) => state.activePair);
  const loadPair = usePairStore((state) => state.loadPair);
  const messages = useChatStore((state) => state.messages);
  const { initiateAudioCall, initiateVideoCall } = useInitiateCall(signalingChannel);

  const messagesLengthRef = useRef(messages.length);
  messagesLengthRef.current = messages.length;
  const isNearBottomRef = useRef(true);
  const hasCompletedInitialScrollRef = useRef(false);
  const pendingForceScrollRef = useRef(false);
  const prevMessageCountRef = useRef(messages.length);
  const prevLastMessageIdRef = useRef<string | null>(messages[messages.length - 1]?.id ?? null);

  const executeScrollToEnd = useCallback((animated: boolean) => {
    flatListRef.current?.scrollToEnd({ animated });
  }, []);

  const scrollToEnd = useCallback(() => {
    isNearBottomRef.current = true;
    hasCompletedInitialScrollRef.current = true;
    executeScrollToEnd(true);
  }, [executeScrollToEnd]);

  const handleKeyboardShow = useCallback(() => {
    const decision = decideAutoScroll({
      reason: 'keyboard_show',
      messageCount: messagesLengthRef.current,
      isNearBottom: isNearBottomRef.current,
      hasCompletedInitialScroll: hasCompletedInitialScrollRef.current,
    });
    if (decision.shouldScroll) {
      executeScrollToEnd(decision.animated);
    }
  }, [executeScrollToEnd]);

  const { composerBottomPadding } = useChatKeyboardClearance({
    bottomInset: insets.bottom,
    onKeyboardShow: handleKeyboardShow,
  });

  // Mark messages read, hydrate stored thread, and re-anchor at bottom on tab focus.
  useFocusEffect(
    useCallback(() => {
      isNearBottomRef.current = true;
      loadPair();
      useChatStore.getState().init();
      useChatStore.getState().setChatFocused(true);

      const decision = decideAutoScroll({
        reason: 'init_or_focus',
        messageCount: messagesLengthRef.current,
        isNearBottom: true,
        hasCompletedInitialScroll: hasCompletedInitialScrollRef.current,
      });

      const timer = decision.shouldScroll
        ? setTimeout(() => {
            hasCompletedInitialScrollRef.current = true;
            executeScrollToEnd(decision.animated);
          }, 50)
        : null;

      return () => {
        if (timer) clearTimeout(timer);
        useChatStore.getState().setChatFocused(false);
      };
    }, [loadPair, executeScrollToEnd])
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

  const lastMessage = messages[messages.length - 1];
  const lastMessageId = lastMessage?.id ?? null;
  const lastMessageSender = lastMessage?.sender ?? null;

  // Auto-scroll smartly on new messages: always on my sends / initial load, only when near bottom for incoming.
  useEffect(() => {
    const prevCount = prevMessageCountRef.current;
    const prevLastId = prevLastMessageIdRef.current;
    prevMessageCountRef.current = messages.length;
    prevLastMessageIdRef.current = lastMessageId;

    if (messages.length === 0) {
      hasCompletedInitialScrollRef.current = false;
      isNearBottomRef.current = true;
      return;
    }

    const appended = messages.length > prevCount || lastMessageId !== prevLastId;
    if (!appended) return;

    const reason =
      prevCount === 0
        ? 'init_or_focus'
        : lastMessageSender === 'me'
          ? 'outgoing_message'
          : 'incoming_message';

    if (reason === 'outgoing_message') {
      isNearBottomRef.current = true;
      pendingForceScrollRef.current = true;
    }

    const decision = decideAutoScroll({
      reason,
      messageCount: messages.length,
      isNearBottom: isNearBottomRef.current,
      hasCompletedInitialScroll: hasCompletedInitialScrollRef.current,
    });

    if (!decision.shouldScroll) return;

    const timer = setTimeout(() => {
      hasCompletedInitialScrollRef.current = true;
      executeScrollToEnd(decision.animated);
    }, 60);
    return () => clearTimeout(timer);
  }, [messages.length, lastMessageId, lastMessageSender, executeScrollToEnd]);

  const handleThreadScrollBeginDrag = useCallback(() => {
    hasCompletedInitialScrollRef.current = true;
  }, []);

  const handleThreadScroll = useCallback((metrics: ScrollViewportMetrics) => {
    if (!hasCompletedInitialScrollRef.current) return;
    isNearBottomRef.current = isScrollNearBottom(metrics);
  }, []);

  const handleThreadContentSizeChange = useCallback(() => {
    const count = messagesLengthRef.current;
    if (count === 0) return;

    if (pendingForceScrollRef.current) {
      pendingForceScrollRef.current = false;
      isNearBottomRef.current = true;
      hasCompletedInitialScrollRef.current = true;
      executeScrollToEnd(true);
      return;
    }

    const decision = decideAutoScroll({
      reason: 'content_size_change',
      messageCount: count,
      isNearBottom: isNearBottomRef.current,
      hasCompletedInitialScroll: hasCompletedInitialScrollRef.current,
    });

    if (decision.shouldScroll) {
      hasCompletedInitialScrollRef.current = true;
      executeScrollToEnd(decision.animated);
    }
  }, [executeScrollToEnd]);

  const refreshLocationDraft = useCallback(async (): Promise<void> => {
    const requestId = ++draftRequestIdRef.current;
    setLocationDraftLoading(true);
    setLocationDraftError(null);

    try {
      const cachedCoordinate = useLocationStore.getState().myTelemetry.coordinate;
      const { placeRepo } = getDatabaseClient().getRepositories();
      const resolved = await resolveCurrentLocationShare({
        cachedCoordinate,
        placeRepository: placeRepo,
        gateway: locationGateway,
      });

      if (draftRequestIdRef.current !== requestId) return;

      if (!resolved) {
        setLocationDraft(null);
        setLocationDraftError('Unable to read current GPS location. Please try again.');
        return;
      }

      setLocationDraft(resolved);
    } catch (err) {
      if (draftRequestIdRef.current !== requestId) return;
      console.warn('[ChatScreen] Failed to resolve current GPS location:', err);
      setLocationDraftError('Failed to resolve current GPS location.');
    } finally {
      if (draftRequestIdRef.current === requestId) {
        setLocationDraftLoading(false);
      }
    }
  }, [locationGateway]);

  const openLocationShareSheet = useCallback(async (): Promise<void> => {
    setLocationDraft(null);
    setLocationDraftError(null);
    setLocationShareSheetVisible(true);
    await refreshLocationDraft();
  }, [refreshLocationDraft]);

  const closeLocationShareSheet = useCallback(() => {
    draftRequestIdRef.current += 1;
    setLocationShareSheetVisible(false);
    setLocationDraftLoading(false);
  }, []);

  const confirmLocationShare = useCallback(
    async (note?: string): Promise<void> => {
      const pair = usePairStore.getState().activePair;
      if (!pair || !locationDraft || locationSending) return;

      setLocationSending(true);
      try {
        const { messageRepo } = getDatabaseClient().getRepositories();
        const chatState = useChatStore.getState();

        await dispatchLocationShare({
          location: locationDraft,
          note,
          activePair: pair,
          nextSequenceNumber: chatState.messages.length + 1,
          sendUseCase: sendUseCaseRef.current,
          messageRepo,
          signalingPort: signalingChannel,
          addOutgoingMessage: chatState.addOutgoingMessage,
        });
        setLocationShareSheetVisible(false);
      } catch (err) {
        console.warn('[ChatScreen] Failed to send location card:', err);
      } finally {
        setLocationSending(false);
      }
    },
    [locationDraft, locationSending, signalingChannel]
  );

  const openLocationCardActions = useCallback((location: LocationSharePayload) => {
    setSelectedLocationCard(location);
  }, []);

  const closeLocationCardActions = useCallback(() => {
    setSelectedLocationCard(null);
  }, []);

  const viewLocationOnRadar = useCallback(() => {
    if (!selectedLocationCard) return;
    useLocationStore.getState().setFocusedLocation({
      latitude: selectedLocationCard.latitude,
      longitude: selectedLocationCard.longitude,
      title: selectedLocationCard.title,
      note: selectedLocationCard.note,
    });
    setSelectedLocationCard(null);
    router.push('/');
  }, [selectedLocationCard, router]);

  const openLocationInExternalMaps = useCallback(async (): Promise<void> => {
    const target = selectedLocationCard;
    if (!target) return;
    setSelectedLocationCard(null);
    await openInExternalMaps(target);
  }, [selectedLocationCard]);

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
        locationShareSheetVisible,
        locationDraft,
        locationDraftLoading,
        locationDraftError,
        locationSending,
        selectedLocationCard,
      },
      actions: {
        openLocationShareSheet,
        closeLocationShareSheet,
        refreshLocationDraft,
        confirmLocationShare,
        openLocationCardActions,
        closeLocationCardActions,
        viewLocationOnRadar,
        openLocationInExternalMaps,
        initiateVoiceCall: initiateVoiceCallAction,
        initiateVideoCall: initiateVideoCallAction,
        openPairing,
        scrollToEnd,
        handleThreadScroll,
        handleThreadScrollBeginDrag,
        handleThreadContentSizeChange,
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
      locationShareSheetVisible,
      locationDraft,
      locationDraftLoading,
      locationDraftError,
      locationSending,
      selectedLocationCard,
      openLocationShareSheet,
      closeLocationShareSheet,
      refreshLocationDraft,
      confirmLocationShare,
      openLocationCardActions,
      closeLocationCardActions,
      viewLocationOnRadar,
      openLocationInExternalMaps,
      initiateVoiceCallAction,
      initiateVideoCallAction,
      openPairing,
      scrollToEnd,
      handleThreadScroll,
      handleThreadScrollBeginDrag,
      handleThreadContentSizeChange,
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
