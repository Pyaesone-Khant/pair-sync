import { describe, it, expect, beforeEach } from 'vitest';
import { SendMessageUseCase } from './send-message.usecase';
import { ReceiveMessageUseCase } from './receive-message.usecase';
import { Pair, PairStatus } from '../../domain/pairing/pair';
import { CiphertextEnvelope } from '../../domain/messaging/ciphertext-envelope';
import { IPairRepository, IMessageRepository } from '../ports/repositories';
import { ISignalingPort } from '../ports/signaling';

class InMemoryPairRepo implements IPairRepository {
  constructor(private activePair: Pair | null = null) {}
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
    if (this.activePair && this.activePair.id === id) {
      if (status === PairStatus.Active) {
        this.activePair.activate();
      } else if (status === PairStatus.Revoked) {
        this.activePair.revoke();
      }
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

class InMemoryMessageRepo implements IMessageRepository {
  public envelopes: Array<{
    envelope: CiphertextEnvelope;
    direction: 'incoming' | 'outgoing';
    deliveryStatus: 'pending' | 'sent' | 'delivered' | 'read';
    isRead: boolean;
  }> = [];

  async saveEnvelope(
    envelope: CiphertextEnvelope,
    direction: 'incoming' | 'outgoing',
    deliveryStatus: 'pending' | 'sent' | 'delivered' | 'read' = 'delivered',
    isRead = false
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

class DummySignalingPort implements ISignalingPort {
  async joinPairRoom(): Promise<void> {}
  async leavePairRoom(): Promise<void> {}
  async sendEnvelope(): Promise<void> {}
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

describe('ReceiveMessageUseCase (ADR 0004 & Signal Ratchet Decryption)', () => {
  let pairRepo: InMemoryPairRepo;
  let messageRepo: InMemoryMessageRepo;
  let signalingPort: DummySignalingPort;
  let sendUseCase: SendMessageUseCase;
  let receiveUseCase: ReceiveMessageUseCase;

  beforeEach(() => {
    const pair = new Pair({
      id: 'pair-unit-test',
      localDeviceId: 'local-phone',
      peerDeviceId: 'peer-phone',
      peerPublicKey: 'peer-key',
      status: PairStatus.Active,
    });

    pairRepo = new InMemoryPairRepo(pair);
    messageRepo = new InMemoryMessageRepo();
    signalingPort = new DummySignalingPort();

    sendUseCase = new SendMessageUseCase(pairRepo, messageRepo, signalingPort);
    receiveUseCase = new ReceiveMessageUseCase(pairRepo, messageRepo);
  });

  it('decrypts an envelope produced by SendMessageUseCase and saves to repository', async () => {
    const originalText = 'Hello from the other side! Meet at the safe place.';
    const envelope = await sendUseCase.execute(originalText);

    // Swap sender & recipient to simulate incoming packet from peer
    const incomingEnvelope = new CiphertextEnvelope({
      id: envelope.id,
      senderDeviceId: 'peer-phone',
      recipientDeviceId: 'local-phone',
      iv: envelope.iv,
      ciphertext: envelope.ciphertext,
      sequenceNumber: envelope.sequenceNumber,
      ratchetPublicKey: envelope.ratchetPublicKey,
      timestamp: envelope.timestamp,
    });

    const decrypted = await receiveUseCase.execute(incomingEnvelope);

    expect(decrypted.plaintext).toBe(originalText);
    expect(decrypted.envelopeId).toBe(envelope.id);

    // Verify saved to local repository as 'incoming'
    const lastSaved = messageRepo.envelopes[messageRepo.envelopes.length - 1];
    expect(lastSaved.direction).toBe('incoming');
    expect(lastSaved.envelope.id).toBe(envelope.id);
  });

  it('decrypts plain prefix envelope via static decryptEnvelope helper', async () => {
    const envelope = new CiphertextEnvelope({
      id: 'plain-test',
      senderDeviceId: 'peer-phone',
      recipientDeviceId: 'local-phone',
      iv: 'dummy-iv',
      ciphertext: 'plain:Meeting you at the coffee shop',
      sequenceNumber: 1,
      ratchetPublicKey: 'dummy-key',
      timestamp: Date.now(),
    });

    const decrypted = await ReceiveMessageUseCase.decryptEnvelope(envelope);
    expect(decrypted).toBe('Meeting you at the coffee shop');
  });

  it('rejects envelope if senderDeviceId does not match active pair', async () => {
    const envelope = new CiphertextEnvelope({
      id: 'fake-id',
      senderDeviceId: 'untrusted-intruder',
      recipientDeviceId: 'local-phone',
      iv: 'iv',
      ciphertext: 'ciphertext',
      sequenceNumber: 0,
      ratchetPublicKey: 'key',
      timestamp: Date.now(),
    });

    await expect(receiveUseCase.execute(envelope)).rejects.toThrow(
      'Rejected envelope from untrusted sender'
    );
  });
});
