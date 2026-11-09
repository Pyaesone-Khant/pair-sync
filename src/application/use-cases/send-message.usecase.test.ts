import { describe, it, expect, beforeEach } from 'vitest';
import { SendMessageUseCase } from './send-message.usecase';
import { IPairRepository, IMessageRepository } from '../ports/repositories';
import { ISignalingPort } from '../ports/signaling';
import { Pair, PairStatus } from '../../domain/pairing/pair';
import { CiphertextEnvelope } from '../../domain/messaging/ciphertext-envelope';

class FakePairRepository implements IPairRepository {
  constructor(public activePair: Pair | null = null) {}
  async getActivePair(): Promise<Pair | null> {
    return this.activePair;
  }
  async getAllPairs(): Promise<Pair[]> {
    return this.activePair ? [this.activePair] : [];
  }
  async getPairCount(): Promise<number> {
    return this.activePair ? 1 : 0;
  }
  async savePair(pair: Pair): Promise<void> {
    this.activePair = pair;
  }
  async updatePairStatus(id: string, status: PairStatus): Promise<void> {
    if (this.activePair) {
      if (status === PairStatus.Active) this.activePair.activate();
      if (status === PairStatus.Revoked) this.activePair.revoke();
    }
  }
  async deletePair(id: string): Promise<void> {
    if (this.activePair && this.activePair.id === id) {
      this.activePair = null;
    }
  }
  async updatePeerProfile(id: string, name: string, avatarUrl?: string | null): Promise<void> {
    if (this.activePair && this.activePair.id === id) {
      this.activePair.setPeerProfile(name, avatarUrl);
    }
  }
}

class FakeMessageRepository implements IMessageRepository {
  public envelopes: Array<{
    envelope: CiphertextEnvelope;
    direction: 'incoming' | 'outgoing';
    deliveryStatus: 'pending' | 'sent' | 'delivered' | 'read';
    isRead: boolean;
  }> = [];

  async saveEnvelope(
    envelope: CiphertextEnvelope,
    direction: 'incoming' | 'outgoing' = 'outgoing',
    deliveryStatus: 'pending' | 'sent' | 'delivered' | 'read' = 'sent',
    isRead = true
  ): Promise<void> {
    this.envelopes.push({ envelope, direction, deliveryStatus, isRead });
  }

  async getRecentEnvelopes(): Promise<CiphertextEnvelope[]> {
    return this.envelopes.map((e) => e.envelope);
  }

  async getRecentStoredMessages() {
    return this.envelopes.map((e) => ({
      envelope: e.envelope,
      direction: e.direction,
      deliveryStatus: e.deliveryStatus,
      isRead: e.isRead,
    }));
  }

  async markDelivered(id: string): Promise<void> {
    const item = this.envelopes.find((e) => e.envelope.id === id);
    if (item) item.deliveryStatus = 'delivered';
  }

  async updateDeliveryStatus(
    id: string,
    status: 'pending' | 'sent' | 'delivered' | 'read'
  ): Promise<void> {
    const item = this.envelopes.find((e) => e.envelope.id === id);
    if (item) item.deliveryStatus = status;
  }

  async getUnreadCount(): Promise<number> {
    return this.envelopes.filter(
      (e) => e.direction === 'incoming' && !e.isRead
    ).length;
  }

  async markMessagesAsRead(messageIds: string[]): Promise<void> {
    const set = new Set(messageIds);
    for (const e of this.envelopes) {
      if (set.has(e.envelope.id)) e.isRead = true;
    }
  }

  async markAllAsRead(): Promise<string[]> {
    const ids: string[] = [];
    for (const e of this.envelopes) {
      if (e.direction === 'incoming' && !e.isRead) {
        e.isRead = true;
        ids.push(e.envelope.id);
      }
    }
    return ids;
  }

  async getMessageDeliveryStatus(id: string): Promise<string | null> {
    const item = this.envelopes.find((e) => e.envelope.id === id);
    return item ? item.deliveryStatus : null;
  }
}

class FakeSignalingPort implements ISignalingPort {
  public dispatchedEnvelopes: CiphertextEnvelope[] = [];
  async joinPairRoom(): Promise<void> {}
  async leavePairRoom(): Promise<void> {}
  async sendEnvelope(envelope: CiphertextEnvelope): Promise<void> {
    this.dispatchedEnvelopes.push(envelope);
  }
  async broadcastLocation(): Promise<void> {}
  async sendPeerGaze(): Promise<void> {}
  async sendCallSignal(): Promise<void> {}
  async sendVideoFrame(): Promise<void> {}
  async sendMessageAck(): Promise<void> {}
  async sendPeerProfile(): Promise<void> {}
  onEnvelopeReceived(): () => void {
    return () => {};
  }
  onLocationReceived(): () => void {
    return () => {};
  }
  onPeerGazeReceived(): () => void {
    return () => {};
  }
  onCallSignalReceived(): () => void {
    return () => {};
  }
  onVideoFrameReceived(): () => void {
    return () => {};
  }
  onMessageAckReceived(): () => void {
    return () => {};
  }
  onPeerProfileReceived(): () => void {
    return () => {};
  }
}

describe('SendMessageUseCase (ADR 0004 & E2EE Blind Relay)', () => {
  let pairRepo: FakePairRepository;
  let messageRepo: FakeMessageRepository;
  let signalingPort: FakeSignalingPort;
  let useCase: SendMessageUseCase;

  beforeEach(() => {
    const pair = new Pair({
      id: 'pair-1',
      localDeviceId: 'device-alice',
      peerDeviceId: 'device-bob',
      peerPublicKey: 'bob-key-pub',
    });
    pair.activate();

    pairRepo = new FakePairRepository(pair);
    messageRepo = new FakeMessageRepository();
    signalingPort = new FakeSignalingPort();

    useCase = new SendMessageUseCase(pairRepo, messageRepo, signalingPort);
  });

  it('fails if no active Pair is bonded', async () => {
    pairRepo.activePair = null;

    await expect(useCase.execute('Hello Bob!')).rejects.toThrow(
      'Cannot send message without an active Pair'
    );
  });

  it('rejects empty message content', async () => {
    await expect(useCase.execute('   ')).rejects.toThrow(
      'Message content cannot be empty'
    );
  });

  it('encrypts payload into CiphertextEnvelope, stores locally, and dispatches to blind relay', async () => {
    const envelope = await useCase.execute('Hey, on my way home!');

    expect(envelope.senderDeviceId).toBe('device-alice');
    expect(envelope.recipientDeviceId).toBe('device-bob');
    expect(envelope.ciphertext).toBeDefined();
    expect(envelope.iv).toBeDefined();
    expect(envelope.sequenceNumber).toBe(0);

    // Stored in local SQLite
    expect(messageRepo.envelopes.length).toBe(1);
    expect(messageRepo.envelopes[0].envelope.id).toBe(envelope.id);

    // Dispatched to Supabase blind relay
    expect(signalingPort.dispatchedEnvelopes.length).toBe(1);
    expect(signalingPort.dispatchedEnvelopes[0].id).toBe(envelope.id);
  });

  it('increments sequence numbers monotonically for successive messages', async () => {
    const env1 = await useCase.execute('Message 1');
    const env2 = await useCase.execute('Message 2');

    expect(env1.sequenceNumber).toBe(0);
    expect(env2.sequenceNumber).toBe(1);
  });
});
