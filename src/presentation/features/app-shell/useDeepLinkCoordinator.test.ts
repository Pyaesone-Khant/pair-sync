import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('expo-linking', () => ({
  addEventListener: vi.fn(() => ({ remove: vi.fn() })),
  getInitialURL: vi.fn().mockResolvedValue(null),
}));

import { executeDeepLinkIntents } from '@/presentation/features/app-shell/useDeepLinkCoordinator';
import { parseDeepLinkIntents } from '@/presentation/features/app-shell/deep-link-parser';
import { useAuthStore } from '@/presentation/stores/auth-store';
import { useCallStore } from '@/presentation/stores/call-store';
import { Pair } from '@/domain/pairing/pair';

describe('executeDeepLinkIntents (App Shell Deep-Link Coordinator)', () => {
  const mockAuthService = {
    handleAuthRedirectUrl: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
  };
  const mockSignOutStore = vi.fn().mockResolvedValue(undefined);
  const mockSetPair = vi.fn().mockResolvedValue(undefined);
  const mockGetDeviceId = vi.fn().mockResolvedValue('local-dev-1');

  beforeEach(() => {
    vi.clearAllMocks();
    useCallStore.getState().reset();
    useAuthStore.setState({ account: null, isAuthenticated: false, isInitialized: true });
  });

  it('handles dev_login deep links by authenticating test account', async () => {
    await executeDeepLinkIntents(parseDeepLinkIntents('pairsync://app?dev_login=1'), {
      authService: mockAuthService,
      signOutStore: mockSignOutStore,
      setPair: mockSetPair,
      getDeviceId: mockGetDeviceId,
    });

    const authState = useAuthStore.getState();
    expect(authState.isAuthenticated).toBe(true);
    expect(authState.account?.email).toBe('test@pairsync.app');
  });

  it('handles call simulation deep links via call store', async () => {
    await executeDeepLinkIntents(parseDeepLinkIntents('pairsync://call/incoming?video=1'), {
      authService: mockAuthService,
      signOutStore: mockSignOutStore,
      setPair: mockSetPair,
      getDeviceId: mockGetDeviceId,
    });
    expect(useCallStore.getState().status).toBe('incoming_ringing');
    expect(useCallStore.getState().isVideo).toBe(true);

    await executeDeepLinkIntents(parseDeepLinkIntents('pairsync://call/end'), {
      authService: mockAuthService,
      signOutStore: mockSignOutStore,
      setPair: mockSetPair,
      getDeviceId: mockGetDeviceId,
    });
    expect(useCallStore.getState().status).toBe('ended');
  });

  it('handles pair_invite deep links by establishing a Pair bond', async () => {
    await executeDeepLinkIntents(
      parseDeepLinkIntents('pairsync://pair?deviceId=peer-99&publicKey=pub-99'),
      {
        authService: mockAuthService,
        signOutStore: mockSignOutStore,
        setPair: mockSetPair,
        getDeviceId: mockGetDeviceId,
      }
    );

    expect(mockGetDeviceId).toHaveBeenCalledTimes(1);
    expect(mockSetPair).toHaveBeenCalledTimes(1);
    const createdPair = mockSetPair.mock.calls[0][0] as Pair;
    expect(createdPair.localDeviceId).toBe('local-dev-1');
    expect(createdPair.peerDeviceId).toBe('peer-99');
    expect(createdPair.peerPublicKey).toBe('pub-99');
  });

  it('routes auth_callback and logout intents to auth service', async () => {
    await executeDeepLinkIntents(
      parseDeepLinkIntents('pairsync://auth/callback?access_token=tok&logout=1'),
      {
        authService: mockAuthService,
        signOutStore: mockSignOutStore,
        setPair: mockSetPair,
        getDeviceId: mockGetDeviceId,
      }
    );

    expect(mockAuthService.handleAuthRedirectUrl).toHaveBeenCalledWith(
      'pairsync://auth/callback?access_token=tok&logout=1'
    );
    expect(mockAuthService.signOut).toHaveBeenCalledTimes(1);
    expect(mockSignOutStore).toHaveBeenCalledTimes(1);
  });
});
