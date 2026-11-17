import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getSupabaseAuthService } from '@/infrastructure/auth/supabase-auth-service';
import { getOrCreateLocalDeviceId } from '@/infrastructure/security/device-key-manager';
import { useAuthStore } from '@/presentation/stores/auth-store';
import { usePairStore } from '@/presentation/stores/pair-store';

export interface ProfileIdentityContract {
  state: {
    displayName: string;
    email: string;
    initials: string;
    pairCount: number;
    deviceId: string;
    hasAccount: boolean;
  };
  actions: {
    confirmSignOut: () => void;
  };
  meta: {
    isLoading: boolean;
  };
}

/**
 * Headless controller hook managing profile identity, device pairing stats, and sign-out flow.
 * Parallelizes initial SQLite pair count and device ID reads (`async-parallel`) on screen focus.
 */
export function useProfileIdentity(): ProfileIdentityContract {
  const account = useAuthStore((state) => state.account);
  const isLoading = useAuthStore((state) => state.isLoading);
  const pairCount = usePairStore((state) => state.pairCount);
  const loadPair = usePairStore((state) => state.loadPair);
  const [deviceId, setDeviceId] = useState<string>('...');

  useFocusEffect(
    useCallback(() => {
      let mounted = true;

      async function loadPairedStats() {
        try {
          const [, id] = await Promise.all([loadPair(), getOrCreateLocalDeviceId()]);
          if (mounted) {
            setDeviceId(id);
          }
        } catch (err) {
          console.warn('[useProfileIdentity] Failed to load pair stats:', err);
        }
      }

      void loadPairedStats();

      return () => {
        mounted = false;
      };
    }, [loadPair])
  );

  const confirmSignOut = useCallback(() => {
    Alert.alert(
      'Sign Out of Google',
      'Are you sure you want to sign out? Your physical 1:1 hardware keys and local SQLite messages will remain safely stored on your device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await useAuthStore.getState().signOut(getSupabaseAuthService());
          },
        },
      ]
    );
  }, []);

  return {
    state: {
      displayName: account?.getDisplayName() || 'PairSync User',
      email: account?.email || 'authenticated@gmail.com',
      initials: account?.getInitials() || 'PS',
      pairCount,
      deviceId,
      hasAccount: Boolean(account),
    },
    actions: {
      confirmSignOut,
    },
    meta: {
      isLoading,
    },
  };
}
