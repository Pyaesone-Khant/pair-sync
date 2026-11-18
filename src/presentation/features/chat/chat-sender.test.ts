import { describe, expect, it, vi } from 'vitest';
import { Pair } from '@/domain/pairing/pair';
import { CiphertextEnvelope } from '@/domain/messaging/ciphertext-envelope';
import { format12HourTime } from '@/presentation/stores/chat-store';
import {
  dispatchChatMessage,
  dispatchLocationPing,
  dispatchLocationShare,
  formatLocationPingText,
} from '@/presentation/features/chat/chat-sender';
import { encodeLocationShare } from '@/domain/messaging/location-share';

function createActivePair(): Pair {
  return new Pair({
    id: 'pair-1',
    localDeviceId: 'dev-local',
    peerDeviceId: 'dev-peer',
    peerName: 'Mina',
    peerPublicKey: 'aa'.repeat(32),
    createdAt: 1700000000000,
  });
}

describe('chat-sender', () => {
  it('formats live coordinates to 4 decimal places or shows GPS acquiring fallback', () => {
    expect(formatLocationPingText({ latitude: 16.80523, longitude: 96.15617 })).toBe(
      '📍 Live Location: 16.8052°, 96.1562°'
    );
    expect(formatLocationPingText(null)).toBe('📍 Location ping (acquiring GPS fix...)');
  });

  it('ignores blank or whitespace-only text', async () => {
    const addOutgoingMessage = vi.fn();
    const result = await dispatchChatMessage({
      text: '   \n ',
      activePair: createActivePair(),
      nextSequenceNumber: 1,
      sendUseCase: null,
      messageRepo: { saveEnvelope: vi.fn() },
      signalingPort: { sendEnvelope: vi.fn() },
      addOutgoingMessage,
    });

    expect(result).toBeNull();
    expect(addOutgoingMessage).not.toHaveBeenCalled();
  });

  it('uses primary SendMessageUseCase when available and records outgoing item', async () => {
    const envelope = new CiphertextEnvelope({
      id: 'env-123',
      senderDeviceId: 'dev-local',
      recipientDeviceId: 'dev-peer',
      iv: '123456789012',
      ciphertext: 'encrypted-b64',
      sequenceNumber: 2,
      ratchetPublicKey: 'pub',
      timestamp: 1700000100000,
    });
    const sendUseCase = { execute: vi.fn().mockResolvedValue(envelope) };
    const saveEnvelope = vi.fn();
    const sendEnvelope = vi.fn();
    const addOutgoingMessage = vi.fn();

    const item = await dispatchChatMessage({
      text: '  Hello Mina  ',
      activePair: createActivePair(),
      nextSequenceNumber: 3,
      sendUseCase,
      messageRepo: { saveEnvelope },
      signalingPort: { sendEnvelope },
      addOutgoingMessage,
    });

    expect(sendUseCase.execute).toHaveBeenCalledWith('Hello Mina');
    expect(saveEnvelope).not.toHaveBeenCalled();
    expect(sendEnvelope).not.toHaveBeenCalled();
    expect(item).toEqual({
      id: 'env-123',
      sender: 'me',
      text: 'Hello Mina',
      timestamp: format12HourTime(1700000100000),
      rawTimestamp: 1700000100000,
      deliveryStatus: 'sent',
      isEncrypted: true,
    });
    expect(addOutgoingMessage).toHaveBeenCalledWith(item);
  });

  it('falls back to canonical plain envelope persistence + signaling when use case fails or is absent', async () => {
    const saveEnvelope = vi.fn().mockResolvedValue(undefined);
    const sendEnvelope = vi.fn().mockResolvedValue(undefined);
    const addOutgoingMessage = vi.fn();
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const failingUseCase = { execute: vi.fn().mockRejectedValue(new Error('ratchet busy')) };
    const fixedNow = () => 1700000200000;

    const itemFromFailure = await dispatchChatMessage({
      text: 'Fallback message',
      activePair: createActivePair(),
      nextSequenceNumber: 5,
      sendUseCase: failingUseCase,
      messageRepo: { saveEnvelope },
      signalingPort: { sendEnvelope },
      addOutgoingMessage,
      now: fixedNow,
    });

    expect(consoleWarn).toHaveBeenCalled();
    expect(saveEnvelope).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '1700000200000',
        senderDeviceId: 'dev-local',
        recipientDeviceId: 'dev-peer',
        ciphertext: 'plain:Fallback message',
        sequenceNumber: 5,
        timestamp: 1700000200000,
      }),
      'outgoing',
      'sent',
      true
    );
    expect(sendEnvelope).toHaveBeenCalledWith(
      expect.objectContaining({ id: '1700000200000' })
    );
    expect(itemFromFailure?.id).toBe('1700000200000');

    consoleWarn.mockRestore();
  });

  it('dispatches location pings through the shared send pipeline', async () => {
    const saveEnvelope = vi.fn().mockResolvedValue(undefined);
    const sendEnvelope = vi.fn().mockResolvedValue(undefined);
    const addOutgoingMessage = vi.fn();

    const item = await dispatchLocationPing({
      coordinate: { latitude: 16.8052, longitude: 96.1561 },
      activePair: createActivePair(),
      nextSequenceNumber: 7,
      sendUseCase: null,
      messageRepo: { saveEnvelope },
      signalingPort: { sendEnvelope },
      addOutgoingMessage,
      now: () => 1700000300000,
    });

    expect(item?.text).toBe('📍 Live Location: 16.8052°, 96.1561°');
    expect(saveEnvelope).toHaveBeenCalledTimes(1);
    expect(sendEnvelope).toHaveBeenCalledTimes(1);
    expect(addOutgoingMessage).toHaveBeenCalledWith(item);
  });

  it('encodes structured location share payloads with optional note and hydrates ChatMessageItem.location', async () => {
    const saveEnvelope = vi.fn().mockResolvedValue(undefined);
    const sendEnvelope = vi.fn().mockResolvedValue(undefined);
    const addOutgoingMessage = vi.fn();

    const baseLocation = {
      latitude: 16.8052,
      longitude: 96.1561,
      title: 'Home',
      subtitle: 'Pyay Road · ±10m',
      placeId: 'place-home',
      placeIcon: 'home',
      capturedAt: 1700000400000,
    };

    const expectedEncoded = encodeLocationShare({
      ...baseLocation,
      note: 'Waiting outside',
    });

    const envelope = new CiphertextEnvelope({
      id: 'env-loc-1',
      senderDeviceId: 'dev-local',
      recipientDeviceId: 'dev-peer',
      iv: '123456789012',
      ciphertext: 'cipher',
      sequenceNumber: 8,
      ratchetPublicKey: 'pub',
      timestamp: 1700000401000,
    });
    const sendUseCase = { execute: vi.fn().mockResolvedValue(envelope) };

    const item = await dispatchLocationShare({
      location: baseLocation,
      note: '  Waiting outside  ',
      activePair: createActivePair(),
      nextSequenceNumber: 8,
      sendUseCase,
      messageRepo: { saveEnvelope },
      signalingPort: { sendEnvelope },
      addOutgoingMessage,
    });

    expect(sendUseCase.execute).toHaveBeenCalledWith(expectedEncoded);
    expect(item?.text).toBe('📍 Home — Waiting outside');
    expect(item?.location).toEqual({
      ...baseLocation,
      note: 'Waiting outside',
    });
    expect(addOutgoingMessage).toHaveBeenCalledWith(item);
  });
});
