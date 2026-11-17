import { act } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/infrastructure/audio/sound-service', () => ({
  getSoundService: vi.fn(),
}));

vi.mock('@/infrastructure/notifications/expo-notification-service', () => ({
  getNotificationService: vi.fn(),
}));

import { renderHook } from '@/test-utils/react-test-helpers';
import { useCallStore } from '@/presentation/stores/call-store';
import { useCallRingtoneController } from '@/presentation/features/app-shell/useCallRingtoneController';
import { routeIncomingCallSignal } from '@/presentation/features/app-shell/useGlobalSignalingBridge';
import { Pair } from '@/domain/pairing/pair';

describe('useCallRingtoneController & routeIncomingCallSignal', () => {
  const mockSound = {
    startIncomingRingtone: vi.fn().mockResolvedValue(undefined),
    stopIncomingRingtone: vi.fn().mockResolvedValue(undefined),
  };
  const mockNotify = {
    sendLocalNotification: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useCallStore.getState().reset();
  });

  it('starts ringtone and sends local notification when status becomes incoming_ringing', () => {
    const hook = renderHook(
      () => useCallRingtoneController({ soundService: mockSound, notificationService: mockNotify }),
      undefined
    );

    expect(mockSound.stopIncomingRingtone).toHaveBeenCalledTimes(1);

    act(() => {
      useCallStore.getState().receiveIncomingCall('call-1', 'Alice', true);
    });

    expect(mockSound.startIncomingRingtone).toHaveBeenCalledTimes(1);
    expect(mockNotify.sendLocalNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Incoming Video Call 📹',
        data: { type: 'call' },
      })
    );

    act(() => {
      useCallStore.getState().endCall();
    });
    expect(mockSound.stopIncomingRingtone).toHaveBeenCalledTimes(2);

    hook.unmount();
  });

  it('ignores local-origin call signals and routes peer offer/answer/hangup cleanly', () => {
    const pair = new Pair({
      id: 'pair-1',
      localDeviceId: 'dev-local',
      peerDeviceId: 'dev-peer',
      peerPublicKey: 'pub-peer',
      peerName: 'Alice',
      peerAvatarUrl: 'https://example.com/a.png',
    });

    // Self-echo ignored
    routeIncomingCallSignal(
      {
        type: 'offer',
        callId: 'c1',
        senderDeviceId: 'dev-local',
        isVideo: false,
        timestamp: 100,
      },
      pair
    );
    expect(useCallStore.getState().status).toBe('idle');

    // Peer offer rings incoming
    routeIncomingCallSignal(
      {
        type: 'offer',
        callId: 'c2',
        senderDeviceId: 'dev-peer',
        isVideo: true,
        sdp: 'sdp-offer',
        timestamp: 101,
      },
      pair
    );
    expect(useCallStore.getState().status).toBe('incoming_ringing');
    expect(useCallStore.getState().partnerName).toBe('Alice');
    expect(useCallStore.getState().incomingSdp).toBe('sdp-offer');

    // Peer answer accepts call
    routeIncomingCallSignal(
      {
        type: 'answer',
        callId: 'c2',
        senderDeviceId: 'dev-peer',
        isVideo: true,
        timestamp: 102,
      },
      pair
    );
    expect(useCallStore.getState().status).toBe('connected');

    // Peer hangup ends call
    routeIncomingCallSignal(
      {
        type: 'hangup',
        callId: 'c2',
        senderDeviceId: 'dev-peer',
        isVideo: true,
        timestamp: 103,
      },
      pair
    );
    expect(useCallStore.getState().status).toBe('ended');
  });
});
