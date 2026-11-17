import { useEffect } from 'react';
import * as Linking from 'expo-linking';
import { getSupabaseAuthService } from '@/infrastructure/auth/supabase-auth-service';
import { useAuthStore } from '@/presentation/stores/auth-store';
import { useCallStore } from '@/presentation/stores/call-store';
import { usePairStore } from '@/presentation/stores/pair-store';
import {
  DeepLinkIntent,
  parseDeepLinkIntents,
} from '@/presentation/features/app-shell/deep-link-parser';
import { Pair } from '@/domain/pairing/pair';

export interface DeepLinkCoordinatorDeps {
  authService: {
    handleAuthRedirectUrl: (url: string) => Promise<void>;
    signOut: () => Promise<void>;
  };
  signOutStore: () => Promise<void>;
  setPair: (pair: Pair) => Promise<void>;
  getDeviceId: () => Promise<string>;
}

/**
 * Executes parsed deep-link intents against auth, call, and pair stores.
 * Kept separate from Linking subscriptions so every intent branch is unit-testable in Node.
 */
export async function executeDeepLinkIntents(
  intents: DeepLinkIntent[],
  deps: DeepLinkCoordinatorDeps
): Promise<void> {
  for (const intent of intents) {
    switch (intent.type) {
      case 'auth_callback': {
        await deps.authService.handleAuthRedirectUrl(intent.url);
        break;
      }
      case 'logout': {
        await deps.authService.signOut();
        await deps.signOutStore();
        break;
      }
      case 'dev_login': {
        const { Account } = await import('@/domain/auth/account');
        const testAccount = new Account({
          id: 'test-user-id',
          email: 'test@pairsync.app',
          fullName: 'Test User',
          avatarUrl:
            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&q=80',
          createdAt: Date.now(),
        });
        useAuthStore.getState().setAccount(testAccount);
        break;
      }
      case 'call_start': {
        useCallStore.getState().startOutgoingCall('My Partner', intent.isVideo);
        break;
      }
      case 'call_incoming': {
        useCallStore
          .getState()
          .receiveIncomingCall('call-sim-123', 'My Partner', intent.isVideo);
        break;
      }
      case 'call_end': {
        useCallStore.getState().endCall();
        break;
      }
      case 'pair_invite': {
        try {
          const localDeviceId = await deps.getDeviceId();
          const newPair = new Pair({
            id: `pair-${Date.now()}`,
            localDeviceId,
            peerDeviceId: intent.peerDeviceId,
            peerPublicKey: intent.peerPublicKey,
          });
          await deps.setPair(newPair);
        } catch (err) {
          console.warn('[useDeepLinkCoordinator] Failed to persist pairing invite:', err);
        }
        break;
      }
    }
  }
}

/**
 * Attaches Expo Linking listeners and handles initial cold-launch URLs.
 */
export function useDeepLinkCoordinator(): void {
  useEffect(() => {
    const authService = getSupabaseAuthService();

    const handleUrl = async (url: string) => {
      if (!url) return;
      const intents = parseDeepLinkIntents(url);
      if (intents.length === 0) return;

      const { getOrCreateLocalDeviceId } = await import(
        '@/infrastructure/security/device-key-manager'
      );

      await executeDeepLinkIntents(intents, {
        authService,
        signOutStore: () => useAuthStore.getState().signOut(authService),
        setPair: (pair) => usePairStore.getState().setPair(pair),
        getDeviceId: getOrCreateLocalDeviceId,
      });
    };

    const urlSub = Linking.addEventListener('url', ({ url }) => {
      void handleUrl(url);
    });

    Linking.getInitialURL().then((initialUrl) => {
      if (initialUrl) {
        void handleUrl(initialUrl);
      }
    });

    return () => {
      urlSub.remove();
    };
  }, []);
}
