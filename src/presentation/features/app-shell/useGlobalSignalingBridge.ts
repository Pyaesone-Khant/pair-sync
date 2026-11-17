import { useEffect } from 'react';
import { CallSignalPayload } from '@/application/ports/signaling';
import { Pair } from '@/domain/pairing/pair';
import { getSoundService } from '@/infrastructure/audio/sound-service';
import { getSignalingChannel } from '@/infrastructure/network/supabase-signaling-channel';
import { getNotificationService } from '@/infrastructure/notifications/expo-notification-service';
import { useAuthStore } from '@/presentation/stores/auth-store';
import { useCallStore } from '@/presentation/stores/call-store';
import { useChatStore } from '@/presentation/stores/chat-store';
import { usePairStore } from '@/presentation/stores/pair-store';

/**
 * Routes an incoming WebRTC signaling packet from the peer into the local call store.
 * Exported purely so offer/answer/hangup transitions can be verified without Supabase sockets.
 */
export function routeIncomingCallSignal(
  signal: CallSignalPayload,
  activePair: Pair | null
): void {
  if (!activePair || signal.senderDeviceId === activePair.localDeviceId) {
    return;
  }

  const callerName = signal.callerName || activePair.peerName || 'Partner';
  const callerAvatar = signal.callerAvatarUrl || activePair.peerAvatarUrl || null;

  if (signal.type === 'offer') {
    const currentCall = useCallStore.getState();
    if (
      currentCall.status === 'incoming_ringing' &&
      currentCall.callId === signal.callId
    ) {
      if (signal.sdp) {
        currentCall.setIncomingSdp(signal.sdp);
      }
    } else if (currentCall.status === 'idle') {
      useCallStore.getState().receiveIncomingCall(
        signal.callId,
        callerName,
        signal.isVideo,
        signal.sdp,
        callerAvatar
      );
    }
  } else if (signal.type === 'answer') {
    useCallStore.getState().acceptCall();
  } else if (signal.type === 'hangup' || signal.type === 'reject') {
    useCallStore.getState().endCall();
  }
}

/**
 * Manages the global Supabase Realtime pair room subscription: peer profile exchange,
 * WebRTC call signaling, encrypted chat envelope delivery chimes, and read ACKs.
 * Subscribes using primitive room identifiers (`rerender-dependencies`) so profile metadata updates
 * never tear down and reconnect the underlying Realtime channel.
 */
export function useGlobalSignalingBridge(): void {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const activePair = usePairStore((state) => state.activePair);
  const pairRoomId = activePair ? activePair.getPairRoomId() : null;
  const localDeviceId = activePair?.localDeviceId ?? null;

  useEffect(() => {
    if (!isAuthenticated || !pairRoomId || !localDeviceId) return;

    let callUnsub: (() => void) | null = null;
    let envelopeUnsub: (() => void) | null = null;
    let ackUnsub: (() => void) | null = null;
    let profileUnsub: (() => void) | null = null;

    async function initSignaling() {
      if (!pairRoomId || !localDeviceId) return;
      const signaling = getSignalingChannel();
      await signaling.joinPairRoom(pairRoomId);

      // Exchange Google display name & avatar with peer
      const account = useAuthStore.getState().account;
      if (account) {
        void signaling.sendPeerProfile({
          senderDeviceId: localDeviceId,
          name: account.getDisplayName(),
          avatarUrl: account.avatarUrl,
          timestamp: Date.now(),
        });
      }

      // Listen for peer Google profile updates
      profileUnsub = signaling.onPeerProfileReceived(async (profile) => {
        const currentPair = usePairStore.getState().activePair;
        if (!currentPair || profile.senderDeviceId === currentPair.localDeviceId) return;
        console.log('[useGlobalSignalingBridge] Peer profile received:', profile.name);
        await usePairStore.getState().updatePeerProfile(profile.name, profile.avatarUrl);
      });

      callUnsub = signaling.onCallSignalReceived((signal) => {
        routeIncomingCallSignal(signal, usePairStore.getState().activePair);
      });

      // Global incoming message listener for sound & notifications (ADR 0004, ADR 0006)
      envelopeUnsub = signaling.onEnvelopeReceived(async (envelope) => {
        const currentPair = usePairStore.getState().activePair;
        if (!currentPair || envelope.senderDeviceId === currentPair.localDeviceId) return;
        console.log('[useGlobalSignalingBridge] Incoming encrypted envelope received');

        await useChatStore.getState().handleIncomingEnvelope(envelope);
        await getSoundService().playMessageChime();

        if (!useChatStore.getState().isChatFocused) {
          const senderTitle = currentPair.peerName || 'Partner';
          await getNotificationService().sendLocalNotification({
            title: senderTitle,
            body: 'New encrypted message',
            data: { type: 'chat_message', id: envelope.id },
            sound: true,
          });
        }
      });

      // Global message delivery / read acknowledgment listener
      ackUnsub = signaling.onMessageAckReceived(async (ack) => {
        const currentPair = usePairStore.getState().activePair;
        if (!currentPair || ack.senderDeviceId === currentPair.localDeviceId) return;
        console.log('[useGlobalSignalingBridge] Incoming message ACK received:', ack.status, ack.messageIds);
        await useChatStore.getState().handleIncomingAck(ack);
      });
    }

    void initSignaling();

    return () => {
      if (callUnsub) callUnsub();
      if (envelopeUnsub) envelopeUnsub();
      if (ackUnsub) ackUnsub();
      if (profileUnsub) profileUnsub();
    };
  }, [isAuthenticated, pairRoomId, localDeviceId]);
}
