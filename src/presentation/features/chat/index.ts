import { ChatComposer } from '@/presentation/features/chat/ChatComposer';
import {
  ChatViewProvider,
  useChatComposer,
  useChatView,
} from '@/presentation/features/chat/ChatContext';
import { ChatHeader } from '@/presentation/features/chat/ChatHeader';
import { ChatThread, EmptyThreadView } from '@/presentation/features/chat/ChatThread';
import { LocationCardActionModal } from '@/presentation/features/chat/LocationCardActionModal';
import { LocationMessageCard } from '@/presentation/features/chat/LocationMessageCard';
import { LocationMiniMapPreview } from '@/presentation/features/chat/LocationMiniMapPreview';
import { LocationShareSheet } from '@/presentation/features/chat/LocationShareSheet';
import { MessageBubbleItem } from '@/presentation/features/chat/MessageBubbleItem';
import { UnpairedChatView } from '@/presentation/features/chat/UnpairedChatView';

export {
  ChatComposer,
  ChatHeader,
  ChatThread,
  ChatViewProvider,
  EmptyThreadView,
  LocationCardActionModal,
  LocationMessageCard,
  LocationMiniMapPreview,
  LocationShareSheet,
  MessageBubbleItem,
  UnpairedChatView,
  useChatComposer,
  useChatView,
};

export {
  dispatchChatMessage,
  dispatchLocationPing,
  dispatchLocationShare,
  formatLocationPingText,
} from '@/presentation/features/chat/chat-sender';

export {
  computeComposerBottomPadding,
  useChatKeyboardClearance,
} from '@/presentation/features/chat/useChatKeyboardClearance';

/**
 * Compound namespace for composing the PairSync Encrypted Chat screen.
 */
export const ChatView = {
  Provider: ChatViewProvider,
  Header: ChatHeader,
  Thread: ChatThread,
  Composer: ChatComposer,
  ShareLocationSheet: LocationShareSheet,
  LocationActionsModal: LocationCardActionModal,
  UnpairedState: UnpairedChatView,
  EmptyThread: EmptyThreadView,
  Bubble: MessageBubbleItem,
};
