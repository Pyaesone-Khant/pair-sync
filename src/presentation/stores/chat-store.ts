import { create } from 'zustand';
import { getDatabaseClient } from '../../infrastructure/database/database-client';
import { getSignalingChannel } from '../../infrastructure/network/supabase-signaling-channel';
import { CiphertextEnvelope } from '../../domain/messaging/ciphertext-envelope';
import {
  formatLocationShareSummary,
  LocationSharePayload,
  parseLocationShare,
} from '../../domain/messaging/location-share';
import { ReceiveMessageUseCase } from '../../application/use-cases/receive-message.usecase';
import { MessageAckPayload } from '../../application/ports/signaling';
import { usePairStore } from './pair-store';

export type MessageDeliveryStatus = 'pending' | 'sent' | 'delivered' | 'read';

export interface ChatMessageItem {
  id: string;
  sender: 'me' | 'partner';
  text: string;
  location?: LocationSharePayload;
  timestamp: string;
  rawTimestamp: number;
  deliveryStatus: MessageDeliveryStatus;
  isEncrypted: boolean;
}

/**
 * Hydrates a {@link ChatMessageItem} from decrypted plaintext, extracting any structured
 * location card payload while preserving a concise readable fallback text string.
 */
export function buildChatMessageItem(params: {
  id: string;
  sender: 'me' | 'partner';
  plaintext: string;
  rawTimestamp: number;
  deliveryStatus: MessageDeliveryStatus;
  isEncrypted?: boolean;
}): ChatMessageItem {
  const location = parseLocationShare(params.plaintext);
  const item: ChatMessageItem = {
    id: params.id,
    sender: params.sender,
    text: location ? formatLocationShareSummary(location) : params.plaintext,
    timestamp: format12HourTime(params.rawTimestamp),
    rawTimestamp: params.rawTimestamp,
    deliveryStatus: params.deliveryStatus,
    isEncrypted: params.isEncrypted ?? true,
  };
  if (location) {
    item.location = location;
  }
  return item;
}

/**
 * Formats a timestamp into a clean 12-hour format (e.g. "10:45 AM", "4:19 PM").
 */
export function format12HourTime(timestamp: number | Date | string): string {
  const date =
    typeof timestamp === 'number' || typeof timestamp === 'string'
      ? new Date(timestamp)
      : timestamp;
  if (isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export interface ChatStoreState {
  messages: ChatMessageItem[];
  unreadCount: number;
  isChatFocused: boolean;

  init: () => Promise<void>;
  setChatFocused: (focused: boolean) => Promise<void>;
  markAllAsRead: () => Promise<string[]>;
  addOutgoingMessage: (msg: ChatMessageItem) => void;
  updateMessageStatus: (id: string, status: MessageDeliveryStatus) => Promise<void>;
  handleIncomingEnvelope: (envelope: CiphertextEnvelope, plaintext?: string) => Promise<void>;
  handleIncomingAck: (ack: MessageAckPayload) => Promise<void>;
  reset: () => void;
}

export const useChatStore = create<ChatStoreState>((set, get) => ({
  messages: [],
  unreadCount: 0,
  isChatFocused: false,

  /**
   * Initializes chat state from SQLite and syncs unread counts.
   */
  init: async () => {
    try {
      const { messageRepo, pairRepo } = getDatabaseClient().getRepositories();
      const activePair = await pairRepo.getActivePair();
      const unread = await messageRepo.getUnreadCount();
      const stored = await messageRepo.getRecentStoredMessages(50);

      const mapped: ChatMessageItem[] = [];
      for (const item of stored) {
        const isMe = activePair ? item.envelope.senderDeviceId === activePair.localDeviceId : item.direction === 'outgoing';
        let text = '';
        try {
          text = await ReceiveMessageUseCase.decryptEnvelope(item.envelope);
        } catch {
          text = item.envelope.ciphertext.startsWith('plain:')
            ? item.envelope.ciphertext.replace('plain:', '')
            : item.envelope.ciphertext;
        }

        mapped.push(
          buildChatMessageItem({
            id: item.envelope.id,
            sender: isMe ? 'me' : 'partner',
            plaintext: text,
            rawTimestamp: item.envelope.timestamp,
            deliveryStatus: item.deliveryStatus,
            isEncrypted: true,
          })
        );
      }

      set({
        messages: mapped,
        unreadCount: unread,
      });
    } catch (err) {
      console.warn('[useChatStore] Failed to initialize chat state:', err);
    }
  },

  /**
   * Tracks whether the Chat screen is actively focused by the user.
   * If focused becomes true, marks unread messages as read and informs peer.
   */
  setChatFocused: async (focused: boolean) => {
    set({ isChatFocused: focused });
    if (focused) {
      await get().markAllAsRead();
    }
  },

  /**
   * Marks all unread incoming messages as read in SQLite and broadcasts a 'read' ACK.
   */
  markAllAsRead: async () => {
    try {
      const { messageRepo } = getDatabaseClient().getRepositories();
      const markedIds = await messageRepo.markAllAsRead();
      set({ unreadCount: 0 });

      if (markedIds.length > 0) {
        const activePair = usePairStore.getState().activePair;
        if (activePair) {
          const ack: MessageAckPayload = {
            messageIds: markedIds,
            status: 'read',
            senderDeviceId: activePair.localDeviceId,
            timestamp: Date.now(),
          };
          await getSignalingChannel().sendMessageAck(ack);
        }
      }
      return markedIds;
    } catch (err) {
      console.warn('[useChatStore] Failed to mark messages as read:', err);
      return [];
    }
  },

  /**
   * Optimistically registers an outgoing message in the store.
   */
  addOutgoingMessage: (msg: ChatMessageItem) => {
    set((state) => ({
      messages: state.messages.some((m) => m.id === msg.id)
        ? state.messages
        : [...state.messages, msg],
    }));
  },

  /**
   * Updates the delivery/read status of a specific message.
   */
  updateMessageStatus: async (id: string, status: MessageDeliveryStatus) => {
    try {
      const { messageRepo } = getDatabaseClient().getRepositories();
      await messageRepo.updateDeliveryStatus(id, status);
      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === id ? { ...m, deliveryStatus: status } : m
        ),
      }));
    } catch (err) {
      console.warn('[useChatStore] Failed to update delivery status:', err);
    }
  },

  /**
   * Ingests an incoming encrypted envelope from peer.
   */
  handleIncomingEnvelope: async (envelope: CiphertextEnvelope, explicitPlaintext?: string) => {
    const isFocused = get().isChatFocused;
    let plaintext = explicitPlaintext;

    if (!plaintext) {
      try {
        plaintext = await ReceiveMessageUseCase.decryptEnvelope(envelope);
      } catch {
        plaintext = envelope.ciphertext.startsWith('plain:')
          ? envelope.ciphertext.replace('plain:', '')
          : envelope.ciphertext;
      }
    }

    const { messageRepo } = getDatabaseClient().getRepositories();
    const isRead = isFocused;
    await messageRepo.saveEnvelope(envelope, 'incoming', 'delivered', isRead);

    const activePair = usePairStore.getState().activePair;
    if (activePair) {
      const ackStatus = isRead ? 'read' : 'delivered';
      const ack: MessageAckPayload = {
        messageIds: [envelope.id],
        status: ackStatus,
        senderDeviceId: activePair.localDeviceId,
        timestamp: Date.now(),
      };
      await getSignalingChannel().sendMessageAck(ack);
    }

    const newMsg = buildChatMessageItem({
      id: envelope.id,
      sender: 'partner',
      plaintext,
      rawTimestamp: envelope.timestamp,
      deliveryStatus: 'delivered',
      isEncrypted: true,
    });

    set((state) => ({
      unreadCount: isRead ? state.unreadCount : state.unreadCount + 1,
      messages: state.messages.some((m) => m.id === envelope.id)
        ? state.messages
        : [...state.messages, newMsg],
    }));
  },

  /**
   * Ingests delivery or read ACKs received from peer.
   */
  handleIncomingAck: async (ack: MessageAckPayload) => {
    try {
      const { messageRepo } = getDatabaseClient().getRepositories();
      for (const id of ack.messageIds) {
        await messageRepo.updateDeliveryStatus(id, ack.status);
      }

      const idSet = new Set(ack.messageIds);
      set((state) => ({
        messages: state.messages.map((m) => {
          if (!idSet.has(m.id) || m.sender !== 'me') return m;
          // Upward status progression: pending -> sent -> delivered -> read
          if (ack.status === 'read') {
            return { ...m, deliveryStatus: 'read' };
          }
          if (ack.status === 'delivered' && m.deliveryStatus !== 'read') {
            return { ...m, deliveryStatus: 'delivered' };
          }
          return m;
        }),
      }));
    } catch (err) {
      console.warn('[useChatStore] Failed to handle incoming ACK:', err);
    }
  },

  /**
   * Resets chat store to blank initial state.
   */
  reset: () => {
    set({
      messages: [],
      unreadCount: 0,
      isChatFocused: false,
    });
  },
}));
