import { useEffect } from 'react';
import { getNotificationService } from '@/infrastructure/notifications/expo-notification-service';
import { getSoundService } from '@/infrastructure/audio/sound-service';
import { useCallStore } from '@/presentation/stores/call-store';

export interface CallRingtoneDeps {
  soundService?: {
    startIncomingRingtone: () => Promise<void>;
    stopIncomingRingtone: () => Promise<void>;
  };
  notificationService?: {
    sendLocalNotification: (opts: {
      title: string;
      body: string;
      data?: Record<string, unknown>;
      sound?: boolean;
    }) => Promise<string | void>;
  };
}

/**
 * Coordinates ringtone audio and incoming telephony notifications based on call store status.
 * Isolated from TabLayout so high-frequency call UI transitions do not re-render the root router shell.
 */
export function useCallRingtoneController(deps: CallRingtoneDeps = {}): void {
  const callStatus = useCallStore((state) => state.status);
  const isVideoCall = useCallStore((state) => state.isVideo);

  useEffect(() => {
    const sound = deps.soundService ?? getSoundService();
    const notify = deps.notificationService ?? getNotificationService();

    if (callStatus === 'incoming_ringing') {
      void sound.startIncomingRingtone();
      void notify.sendLocalNotification({
        title: isVideoCall ? 'Incoming Video Call 📹' : 'Incoming Audio Call 📞',
        body: 'Partner is calling you. Tap to answer.',
        data: { type: 'call' },
        sound: true,
      });
    } else {
      void sound.stopIncomingRingtone();
    }
  }, [callStatus, isVideoCall, deps.soundService, deps.notificationService]);
}
