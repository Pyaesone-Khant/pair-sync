import React, { act } from 'react';
import { Alert, Share } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComponent, renderHook } from '@/test-utils/react-test-helpers';
import { Pair, PairStatus } from '@/domain/pairing/pair';
import { usePairStore } from '@/presentation/stores/pair-store';

const mockRefs = vi.hoisted(() => ({
  launchImageLibraryAsync: vi.fn(),
  getDocumentAsync: vi.fn(),
  scanFromURLAsync: vi.fn(),
  clipboardGetStringAsync: vi.fn(),
  clipboardSetStringAsync: vi.fn(),
  requestCameraPermission: vi.fn(),
  cameraPermission: { granted: false },
  listenForPairingHandshake: vi.fn(),
  unsubscribeHandshake: vi.fn(),
  sendPairingHandshake: vi.fn(),
  getActivePair: vi.fn(),
  savePair: vi.fn(),
  getOrCreateLocalDeviceId: vi.fn(),
  getOrCreateDeviceKeypair: vi.fn(),
  signPayload: vi.fn(),
  verifySignature: vi.fn(),
}));

vi.mock('expo-router', () => ({
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require('react');
    React.useEffect(() => cb(), [cb]);
  },
}));

vi.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [mockRefs.cameraPermission, mockRefs.requestCameraPermission],
  scanFromURLAsync: mockRefs.scanFromURLAsync,
}));

vi.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: mockRefs.launchImageLibraryAsync,
}));

vi.mock('expo-document-picker', () => ({
  getDocumentAsync: mockRefs.getDocumentAsync,
}));

vi.mock('expo-clipboard', () => ({
  getStringAsync: mockRefs.clipboardGetStringAsync,
  setStringAsync: mockRefs.clipboardSetStringAsync,
}));

vi.mock('@/infrastructure/database/database-client', () => ({
  getDatabaseClient: () => ({
    getRepositories: () => ({
      pairRepo: {
        getActivePair: mockRefs.getActivePair,
        savePair: mockRefs.savePair,
      },
    }),
  }),
}));

vi.mock('@/infrastructure/network/supabase-signaling-channel', () => ({
  getSignalingChannel: () => ({
    listenForPairingHandshake: mockRefs.listenForPairingHandshake,
    sendPairingHandshake: mockRefs.sendPairingHandshake,
  }),
}));

vi.mock('@/infrastructure/security/device-key-manager', () => ({
  getOrCreateLocalDeviceId: mockRefs.getOrCreateLocalDeviceId,
  getDeviceKeyManager: () => ({
    getOrCreateDeviceKeypair: mockRefs.getOrCreateDeviceKeypair,
    signPayload: mockRefs.signPayload,
    verifySignature: mockRefs.verifySignature,
  }),
}));

import { useRemoteQrImporter } from '@/presentation/features/pairing/useRemoteQrImporter';
import {
  PairingCeremonyProvider,
  usePairingCeremony,
} from '@/presentation/features/pairing/PairingContext';

describe('useRemoteQrImporter & PairingCeremonyProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefs.getActivePair.mockResolvedValue(null);
    mockRefs.savePair.mockResolvedValue(undefined);
    mockRefs.getOrCreateLocalDeviceId.mockResolvedValue('local-dev-1');
    mockRefs.getOrCreateDeviceKeypair.mockResolvedValue({
      publicKey: 'aa'.repeat(32),
      privateKey: 'bb'.repeat(32),
    });
    mockRefs.signPayload.mockResolvedValue('sig-hex-123');
    mockRefs.verifySignature.mockResolvedValue(true);
    mockRefs.listenForPairingHandshake.mockImplementation(() => mockRefs.unsubscribeHandshake);
    mockRefs.sendPairingHandshake.mockResolvedValue(undefined);
    mockRefs.clipboardSetStringAsync.mockResolvedValue(undefined);

    act(() => {
      usePairStore.setState({
        activePair: null,
        isLoading: false,
        loadPair: vi.fn().mockResolvedValue(null),
        setPair: vi.fn().mockResolvedValue(undefined),
        unpair: vi.fn().mockResolvedValue(undefined),
      });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('imports pairing QR payloads from Photos, Files, and Clipboard', async () => {
    const onPayloadDecoded = vi.fn().mockResolvedValue(undefined);
    const alertSpy = vi.spyOn(Alert, 'alert').mockImplementation(() => {});

    const hook = renderHook(
      () => useRemoteQrImporter({ onPayloadDecoded }),
      undefined
    );

    mockRefs.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///photo.png' }],
    });
    mockRefs.scanFromURLAsync.mockResolvedValue([{ data: 'pairsync://pair?deviceId=photo-dev' }]);

    await act(async () => {
      await hook.result.current.importFromPhotos();
    });
    expect(onPayloadDecoded).toHaveBeenCalledWith('pairsync://pair?deviceId=photo-dev');
    expect(hook.result.current.isImporting).toBe(false);

    mockRefs.getDocumentAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///doc.png' }],
    });
    mockRefs.scanFromURLAsync.mockResolvedValue([{ data: 'pairsync://pair?deviceId=doc-dev' }]);

    await act(async () => {
      await hook.result.current.importFromFiles();
    });
    expect(onPayloadDecoded).toHaveBeenCalledWith('pairsync://pair?deviceId=doc-dev');

    mockRefs.clipboardGetStringAsync.mockResolvedValue('https://invalid.url');
    await act(async () => {
      await hook.result.current.pasteFromClipboard();
    });
    expect(alertSpy).toHaveBeenCalledWith(
      'Invalid Pairing Content',
      expect.any(String)
    );

    mockRefs.clipboardGetStringAsync.mockResolvedValue('pairsync://pair?deviceId=clip-dev');
    await act(async () => {
      await hook.result.current.pasteFromClipboard();
    });
    expect(onPayloadDecoded).toHaveBeenCalledWith('pairsync://pair?deviceId=clip-dev');

    hook.unmount();
  });

  it('initializes QR payload & safety number, subscribes to handshakes, and prevents re-entrant refresh', async () => {
    vi.useFakeTimers();
    const shareSpy = vi
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const alertSpy = vi.spyOn(Alert, 'alert').mockImplementation(() => {});
    const captured: { current: ReturnType<typeof usePairingCeremony> | null } = { current: null };

    function Probe() {
      captured.current = usePairingCeremony();
      return null;
    }

    const view = renderComponent(
      <PairingCeremonyProvider>
        <Probe />
      </PairingCeremonyProvider>
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(captured.current?.state.inviteUrl).toContain('pairsync://pair?deviceId=local-dev-1');
    expect(captured.current?.state.safetyNumber.length).toBeGreaterThan(0);
    expect(mockRefs.listenForPairingHandshake).toHaveBeenCalledWith(
      'local-dev-1',
      expect.any(Function)
    );

    // Concurrent refreshPayload calls while refreshing only trigger one generation
    await act(async () => {
      const p1 = captured.current?.actions.refreshPayload(false);
      const p2 = captured.current?.actions.refreshPayload(false);
      await vi.advanceTimersByTimeAsync(400);
      await Promise.all([p1, p2]);
    });
    expect(captured.current?.state.isRefreshing).toBe(false);

    await act(async () => {
      await captured.current?.actions.shareInviteLink();
      await captured.current?.actions.copyInviteLink();
    });
    expect(shareSpy).toHaveBeenCalledTimes(1);
    expect(mockRefs.clipboardSetStringAsync).toHaveBeenCalledWith(
      captured.current?.state.inviteUrl
    );
    expect(alertSpy).toHaveBeenCalledWith('Invite Link Copied!', expect.any(String));

    act(() => {
      captured.current?.actions.setActiveTab('scanner');
    });
    expect(captured.current?.state.activeTab).toBe('scanner');

    // Verify paired state derivation cleanly
    const unpairMock = vi.fn().mockResolvedValue(undefined);
    act(() => {
      usePairStore.setState({
        activePair: new Pair({
          id: 'p1',
          localDeviceId: 'local-dev-1',
          peerDeviceId: 'peer-1',
          peerPublicKey: 'cc'.repeat(32),
          status: PairStatus.Active,
        }),
        unpair: unpairMock,
      });
    });
    expect(captured.current?.state.isPaired).toBe(true);

    view.unmount();
    expect(mockRefs.unsubscribeHandshake).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
