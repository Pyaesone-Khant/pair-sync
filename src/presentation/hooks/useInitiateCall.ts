import { useCallback } from 'react';
import { ISignalingPort } from '@/application/ports/signaling';
import { getSignalingChannel } from '@/infrastructure/network/supabase-signaling-channel';
import { useAuthStore } from '@/presentation/stores/auth-store';
import { useCallStore } from '@/presentation/stores/call-store';
import { usePairStore } from '@/presentation/stores/pair-store';

export interface InitiateCallActions {
  /** Initiates a 1-to-1 encrypted voice call with the active paired partner. */
  initiateAudioCall: () => string | null;
  /** Initiates a 1-to-1 encrypted video call with the active paired partner. */
  initiateVideoCall: () => string | null;
}

/**
 * Shared outgoing WebRTC call coordinator hook.
 * Reads pair and Google profile stores lazily inside callbacks (`rerender-defer-reads`)
 * so calling screens never re-render when unrelated auth or call state mutates.
 */
export function useInitiateCall(
  signalingPortOverride?: Pick<ISignalingPort, 'sendCallSignal'>
): InitiateCallActions {
  const startCall = useCallback(
    (isVideo: boolean): string | null => {
      const activePair = usePairStore.getState().activePair;
      if (!activePair) {
        return null;
      }

      const myAccount = useAuthStore.getState().account;
      const partnerDisplayName = activePair.peerName || 'Partner';
      const partnerAvatarUrl = activePair.peerAvatarUrl ?? null;
      const callerName = myAccount?.getDisplayName() || 'Partner';
      const callerAvatarUrl = myAccount?.avatarUrl ?? null;

      const callId = useCallStore
        .getState()
        .startOutgoingCall(partnerDisplayName, isVideo, partnerAvatarUrl);

      const channel = signalingPortOverride ?? getSignalingChannel();
      channel
        .sendCallSignal({
          type: 'offer',
          callId,
          senderDeviceId: activePair.localDeviceId,
          callerName,
          callerAvatarUrl,
          isVideo,
          timestamp: Date.now(),
        })
        .catch((err) => {
          console.warn('[useInitiateCall] Failed to dispatch call offer signal:', err);
        });

      return callId;
    },
    [signalingPortOverride]
  );

  const initiateAudioCall = useCallback(() => startCall(false), [startCall]);
  const initiateVideoCall = useCallback(() => startCall(true), [startCall]);

  return {
    initiateAudioCall,
    initiateVideoCall,
  };
}
