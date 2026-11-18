import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { useChatStore, format12HourTime } from './chat-store';
import { encodeLocationShare } from '../../domain/messaging/location-share';
import { DatabaseClient } from '../../infrastructure/database/database-client';
import { CiphertextEnvelope } from '../../domain/messaging/ciphertext-envelope';
import { Pair, PairStatus } from '../../domain/pairing/pair';
import { usePairStore } from './pair-store';

// Mock signaling channel
const mockSignalingChannel = {
  sendMessageAck: vi.fn().mockResolvedValue(undefined),
  sendEnvelope: vi.fn().mockResolvedValue(undefined),
  joinPairRoom: vi.fn().mockResolvedValue(undefined),
  leavePairRoom: vi.fn().mockResolvedValue(undefined),
};

vi.mock('../../infrastructure/network/supabase-signaling-channel', () => ({
  getSignalingChannel: () => mockSignalingChannel,
}));

// Mock default client instance to use in-memory SQLite
let testClient: DatabaseClient;

vi.mock('../../infrastructure/database/database-client', async () => {
  const actual = await vi.importActual<typeof import('../../infrastructure/database/database-client')>(
    '../../infrastructure/database/database-client'
  );
  return {
    ...actual,
    getDatabaseClient: () => testClient,
  };
});

describe('useChatStore (Unread Counting & Read Receipts)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useChatStore.getState().reset();
    usePairStore.getState().reset();

    const rawDb = new DatabaseSync(':memory:');
    testClient = new DatabaseClient(rawDb);
    testClient.initializeTables();

    // Set active pair
    const pair = new Pair({
      id: 'pair-test',
      localDeviceId: 'dev-alice',
      peerDeviceId: 'dev-bob',
      peerPublicKey: 'pub-key-bob',
      status: PairStatus.Active,
    });
    usePairStore.getState().setPair(pair);
  });

  it('formats 12-hour time cleanly', () => {
    const morning = new Date(2026, 10, 9, 9, 5).getTime();
    expect(format12HourTime(morning)).toMatch(/9:05\s*AM/i);

    const evening = new Date(2026, 10, 9, 16, 42).getTime();
    expect(format12HourTime(evening)).toMatch(/4:42\s*PM/i);
  });

  it('increments unread count when incoming envelope arrives while chat is unfocused', async () => {
    const store = useChatStore.getState();
    expect(store.unreadCount).toBe(0);
    expect(store.isChatFocused).toBe(false);

    const envelope = new CiphertextEnvelope({
      id: 'msg-env-1',
      senderDeviceId: 'dev-bob',
      recipientDeviceId: 'dev-alice',
      iv: 'aXYx',
      ciphertext: 'plain:Hello Alice!',
      sequenceNumber: 1,
      ratchetPublicKey: 'pub-key',
      timestamp: Date.now(),
    });

    await store.handleIncomingEnvelope(envelope, 'Hello Alice!');

    const updated = useChatStore.getState();
    expect(updated.unreadCount).toBe(1);
    expect(updated.messages.length).toBe(1);
    expect(updated.messages[0].text).toBe('Hello Alice!');
    expect(updated.messages[0].sender).toBe('partner');

    // Should have sent 'delivered' ACK
    expect(mockSignalingChannel.sendMessageAck).toHaveBeenCalledWith(
      expect.objectContaining({
        messageIds: ['msg-env-1'],
        status: 'delivered',
      })
    );
  });

  it('clears unread count and sends read ACK when user focuses chat screen', async () => {
    const store = useChatStore.getState();

    const envelope = new CiphertextEnvelope({
      id: 'msg-env-2',
      senderDeviceId: 'dev-bob',
      recipientDeviceId: 'dev-alice',
      iv: 'aXYy',
      ciphertext: 'plain:Are you there?',
      sequenceNumber: 2,
      ratchetPublicKey: 'pub-key',
      timestamp: Date.now(),
    });

    await store.handleIncomingEnvelope(envelope, 'Are you there?');
    expect(useChatStore.getState().unreadCount).toBe(1);

    // User navigates into Chat screen
    await store.setChatFocused(true);

    const focusedState = useChatStore.getState();
    expect(focusedState.unreadCount).toBe(0);
    expect(focusedState.isChatFocused).toBe(true);

    // Should have sent 'read' ACK
    expect(mockSignalingChannel.sendMessageAck).toHaveBeenCalledWith(
      expect.objectContaining({
        messageIds: ['msg-env-2'],
        status: 'read',
      })
    );
  });

  it('updates delivery status of outgoing messages upon receiving ACKs', async () => {
    const store = useChatStore.getState();

    store.addOutgoingMessage({
      id: 'msg-outgoing-1',
      sender: 'me',
      text: 'Hey Bob',
      timestamp: '10:00 AM',
      rawTimestamp: 1000,
      deliveryStatus: 'sent',
      isEncrypted: true,
    });

    expect(useChatStore.getState().messages[0].deliveryStatus).toBe('sent');

    // Partner received envelope -> 'delivered' ACK
    await store.handleIncomingAck({
      messageIds: ['msg-outgoing-1'],
      status: 'delivered',
      senderDeviceId: 'dev-bob',
      timestamp: Date.now(),
    });

    expect(useChatStore.getState().messages[0].deliveryStatus).toBe('delivered');

    // Partner opened chat -> 'read' ACK
    await store.handleIncomingAck({
      messageIds: ['msg-outgoing-1'],
      status: 'read',
      senderDeviceId: 'dev-bob',
      timestamp: Date.now(),
    });

    expect(useChatStore.getState().messages[0].deliveryStatus).toBe('read');
  });

  it('hydrates structured location share payloads cleanly on incoming messages and SQLite init reload', async () => {
    const encodedLocation = encodeLocationShare({
      latitude: 16.8052,
      longitude: 96.1561,
      title: 'Home',
      subtitle: 'Kamayut, Yangon · ±10m',
      note: 'Waiting by the gate',
      placeId: 'place-home',
      placeIcon: 'home',
      capturedAt: 1710000000000,
    });

    const envelope = new CiphertextEnvelope({
      id: 'msg-loc-1',
      senderDeviceId: 'dev-bob',
      recipientDeviceId: 'dev-alice',
      iv: 'aXYz',
      ciphertext: `plain:${encodedLocation}`,
      sequenceNumber: 3,
      ratchetPublicKey: 'pub-key',
      timestamp: 1710000005000,
    });

    await useChatStore.getState().handleIncomingEnvelope(envelope);

    const liveMsg = useChatStore.getState().messages[0];
    expect(liveMsg.text).toBe('📍 Home — Waiting by the gate');
    expect(liveMsg.location).toEqual({
      latitude: 16.8052,
      longitude: 96.1561,
      title: 'Home',
      subtitle: 'Kamayut, Yangon · ±10m',
      note: 'Waiting by the gate',
      placeId: 'place-home',
      placeIcon: 'home',
      capturedAt: 1710000000000,
    });

    // Reload from SQLite via init()
    useChatStore.getState().reset();
    await useChatStore.getState().init();

    const reloadedMsg = useChatStore.getState().messages[0];
    expect(reloadedMsg.text).toBe('📍 Home — Waiting by the gate');
    expect(reloadedMsg.location).toEqual(liveMsg.location);
  });
});
