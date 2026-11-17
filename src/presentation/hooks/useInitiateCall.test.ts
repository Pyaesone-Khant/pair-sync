import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Account } from '@/domain/auth/account';
import { Pair } from '@/domain/pairing/pair';
import { ISignalingPort } from '@/application/ports/signaling';
import { useAuthStore } from '@/presentation/stores/auth-store';
import { useCallStore } from '@/presentation/stores/call-store';
import { usePairStore } from '@/presentation/stores/pair-store';
import { renderHook } from '@/test-utils/react-test-helpers';
import { useInitiateCall } from '@/presentation/hooks/useInitiateCall';

describe('useInitiateCall (Shared WebRTC Outgoing Call Signaling)', () => {
  let mockSignaling: Pick<ISignalingPort, 'sendCallSignal'>;

  beforeEach(() => {
    useCallStore.getState().reset();
    useAuthStore.setState({ account: null, isAuthenticated: false, isInitialized: true });
    usePairStore.setState({ activePair: null });
    mockSignaling = {
      sendCallSignal: vi.fn().mockResolvedValue(undefined),
    };
  });

  it('does nothing when there is no active pair', () => {
    const hook = renderHook(
      () => useInitiateCall(mockSignaling as ISignalingPort),
      undefined
    );

    const callId = hook.result.current.initiateAudioCall();

    expect(callId).toBeNull();
    expect(useCallStore.getState().status).toBe('idle');
    expect(mockSignaling.sendCallSignal).not.toHaveBeenCalled();
    hook.unmount();
  });

  it('starts an audio call and dispatches offer signal with fallback caller identity', () => {
    const pair = new Pair({
      id: 'pair-1',
      localDeviceId: 'dev-local',
      peerDeviceId: 'dev-peer',
      peerPublicKey: 'pub-peer',
      peerName: 'Alice',
      peerAvatarUrl: 'https://example.com/alice.png',
    });
    usePairStore.setState({ activePair: pair });

    const hook = renderHook(
      () => useInitiateCall(mockSignaling as ISignalingPort),
      undefined
    );

    const callId = hook.result.current.initiateAudioCall();

    expect(callId).toBeTruthy();
    const callState = useCallStore.getState();
    expect(callState.status).toBe('outgoing_ringing');
    expect(callState.isVideo).toBe(false);
    expect(callState.partnerName).toBe('Alice');
    expect(callState.partnerAvatarUrl).toBe('https://example.com/alice.png');

    expect(mockSignaling.sendCallSignal).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'offer',
        callId,
        senderDeviceId: 'dev-local',
        callerName: 'Partner',
        callerAvatarUrl: null,
        isVideo: false,
      })
    );
    hook.unmount();
  });

  it('starts a video call and forwards authenticated Google caller profile', () => {
    const pair = new Pair({
      id: 'pair-1',
      localDeviceId: 'dev-local',
      peerDeviceId: 'dev-peer',
      peerPublicKey: 'pub-peer',
      peerName: 'Alice',
      peerAvatarUrl: null,
    });
    const account = new Account({
      id: 'acct-1',
      email: 'bob@gmail.com',
      fullName: 'Bob Ross',
      avatarUrl: 'https://example.com/bob.png',
      createdAt: 1000,
    });
    usePairStore.setState({ activePair: pair });
    useAuthStore.setState({ account, isAuthenticated: true, isInitialized: true });

    const hook = renderHook(
      () => useInitiateCall(mockSignaling as ISignalingPort),
      undefined
    );

    const callId = hook.result.current.initiateVideoCall();

    expect(callId).toBeTruthy();
    expect(useCallStore.getState().isVideo).toBe(true);
    expect(mockSignaling.sendCallSignal).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'offer',
        callId,
        senderDeviceId: 'dev-local',
        callerName: 'Bob Ross',
        callerAvatarUrl: 'https://example.com/bob.png',
        isVideo: true,
      })
    );
    hook.unmount();
  });
});
