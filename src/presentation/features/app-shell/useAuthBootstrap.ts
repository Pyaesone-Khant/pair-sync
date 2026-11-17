import { useEffect } from 'react';
import { getSupabaseAuthService } from '@/infrastructure/auth/supabase-auth-service';
import { getNotificationService } from '@/infrastructure/notifications/expo-notification-service';
import { useAuthStore } from '@/presentation/stores/auth-store';
import { useChatStore } from '@/presentation/stores/chat-store';
import { usePairStore } from '@/presentation/stores/pair-store';

/**
 * Bootstraps Supabase auth session, push notifications, and authenticated SQLite store hydration.
 * Separates mount-once auth listeners from `[isAuthenticated]` store hydration (`rerender-split-combined-hooks`).
 */
export function useAuthBootstrap(): void {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const checkSession = useAuthStore((state) => state.checkSession);
  const setAccount = useAuthStore((state) => state.setAccount);

  useEffect(() => {
    const authService = getSupabaseAuthService();
    checkSession(authService);

    const authUnsub = authService.onAuthStateChanged((account) => {
      setAccount(account);
    });

    return () => {
      authUnsub();
    };
  }, [checkSession, setAccount]);

  useEffect(() => {
    if (!isAuthenticated) {
      usePairStore.getState().reset();
      useChatStore.getState().reset();
      return;
    }

    usePairStore.getState().loadPair();
    useChatStore.getState().init();

    getNotificationService()
      .registerForPushNotifications()
      .then((token) => {
        if (token) {
          console.log('[useAuthBootstrap] Push notifications token registered:', token);
        }
      });
  }, [isAuthenticated]);
}
