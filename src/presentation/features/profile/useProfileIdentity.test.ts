import { act, useEffect } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Alert } from 'react-native';

vi.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => {
    useEffect(() => effect(), [effect]);
  },
}));

vi.mock('@/infrastructure/auth/supabase-auth-service', () => ({
  getSupabaseAuthService: vi.fn(() => ({
    signOut: vi.fn().mockResolvedValue(undefined),
  })),
}));

vi.mock('@/infrastructure/security/device-key-manager', () => ({
  getOrCreateLocalDeviceId: vi.fn().mockResolvedValue('device-local-xyz'),
}));

import { Account } from '@/domain/auth/account';
import { useAuthStore } from '@/presentation/stores/auth-store';
import { usePairStore } from '@/presentation/stores/pair-store';
import { renderHook } from '@/test-utils/react-test-helpers';
import { useProfileIdentity } from '@/presentation/features/profile/useProfileIdentity';

describe('useProfileIdentity (Profile Screen Controller)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      account: null,
      isAuthenticated: false,
      isInitialized: true,
      isLoading: false,
    });
    usePairStore.setState({
      activePair: null,
      pairCount: 0,
      loadPair: vi.fn().mockResolvedValue(null),
    });
  });

  it('loads pair count and device id in parallel and provides fallback profile metadata', async () => {
    const loadPairMock = vi.fn().mockImplementation(async () => {
      usePairStore.setState({ pairCount: 1 });
      return null;
    });
    usePairStore.setState({ loadPair: loadPairMock });

    const hook = renderHook(() => useProfileIdentity(), undefined);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(loadPairMock).toHaveBeenCalledTimes(1);
    expect(hook.result.current.state.pairCount).toBe(1);
    expect(hook.result.current.state.deviceId).toBe('device-local-xyz');
    expect(hook.result.current.state.displayName).toBe('PairSync User');
    expect(hook.result.current.state.email).toBe('authenticated@gmail.com');
    expect(hook.result.current.state.initials).toBe('PS');
    expect(hook.result.current.state.hasAccount).toBe(false);
    hook.unmount();
  });

  it('exposes authenticated account details and executes signOut when confirmed', async () => {
    const account = new Account({
      id: 'u-1',
      email: 'alice@gmail.com',
      fullName: 'Alice Wonderland',
      avatarUrl: null,
      createdAt: 1000,
    });
    const signOutMock = vi.fn().mockResolvedValue(undefined);
    useAuthStore.setState({
      account,
      isAuthenticated: true,
      isInitialized: true,
      isLoading: false,
      signOut: signOutMock,
    });

    const alertSpy = vi.spyOn(Alert, 'alert').mockImplementation((_title, _msg, buttons) => {
      const destructive = buttons?.find((b) => b.style === 'destructive');
      void destructive?.onPress?.();
    });

    const hook = renderHook(() => useProfileIdentity(), undefined);
    await act(async () => {
      await Promise.resolve();
    });

    expect(hook.result.current.state.displayName).toBe('Alice Wonderland');
    expect(hook.result.current.state.email).toBe('alice@gmail.com');
    expect(hook.result.current.state.initials).toBe('AW');
    expect(hook.result.current.state.hasAccount).toBe(true);

    hook.result.current.actions.confirmSignOut();
    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(signOutMock).toHaveBeenCalledTimes(1);

    alertSpy.mockRestore();
    hook.unmount();
  });
});
