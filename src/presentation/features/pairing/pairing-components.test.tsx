import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComponent } from '@/test-utils/react-test-helpers';
import { Pair, PairStatus } from '@/domain/pairing/pair';
import type { PairingCeremonyContextValue } from '@/presentation/features/pairing/PairingContext';

const mockRefs = vi.hoisted(() => ({
  setActiveTab: vi.fn(),
  refreshPayload: vi.fn(),
  shareInviteLink: vi.fn(),
  copyInviteLink: vi.fn(),
  unpairDevice: vi.fn(),
  requestCameraPermission: vi.fn(),
  handleBarcodeScanned: vi.fn(),
  resetScanner: vi.fn(),
  importFromPhotos: vi.fn(),
  importFromFiles: vi.fn(),
  pasteFromClipboard: vi.fn(),
  ceremony: null as PairingCeremonyContextValue | null,
}));

vi.mock('expo-camera', () => {
  const React = require('react');
  return {
    CameraView: (props: Record<string, unknown>) => React.createElement('ExpoCameraView', props),
  };
});

vi.mock('expo-clipboard', () => ({
  getStringAsync: vi.fn(),
  setStringAsync: vi.fn(),
}));

vi.mock('expo-document-picker', () => ({
  getDocumentAsync: vi.fn(),
}));

vi.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: vi.fn(),
}));

vi.mock('@/presentation/components/QRCodeDisplay', () => {
  const React = require('react');
  return {
    QRCodeDisplay: ({ value }: { value: string }) =>
      React.createElement('QRCodeDisplay', { 'data-value': value }, value),
  };
});

vi.mock('@/presentation/features/pairing/PairingContext', () => ({
  usePairingCeremony: () => mockRefs.ceremony,
  PairingCeremonyProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import { PairingCeremony } from '@/presentation/features/pairing';

function makeCeremonyState(
  overrides?: Partial<PairingCeremonyContextValue['state']>
): PairingCeremonyContextValue {
  return {
    state: {
      activeTab: 'myCode',
      activePair: null,
      isPaired: false,
      inviteUrl: 'pairsync://pair?deviceId=dev-1',
      safetyNumber: '12345 67890 12345 67890',
      isRefreshing: false,
      isImporting: false,
      scanned: false,
      hasCameraPermission: false,
      ...overrides,
    },
    actions: {
      setActiveTab: mockRefs.setActiveTab,
      refreshPayload: mockRefs.refreshPayload,
      shareInviteLink: mockRefs.shareInviteLink,
      copyInviteLink: mockRefs.copyInviteLink,
      unpairDevice: mockRefs.unpairDevice,
      requestCameraPermission: mockRefs.requestCameraPermission,
      handleBarcodeScanned: mockRefs.handleBarcodeScanned,
      resetScanner: mockRefs.resetScanner,
      importFromPhotos: mockRefs.importFromPhotos,
      importFromFiles: mockRefs.importFromFiles,
      pasteFromClipboard: mockRefs.pasteFromClipboard,
    },
    meta: {
      bottomInset: 34,
    },
  };
}

describe('PairingCeremony compound components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefs.ceremony = makeCeremonyState();
  });

  it('renders header bond badge and switches tabs cleanly', () => {
    const view = renderComponent(
      <>
        <PairingCeremony.Header />
        <PairingCeremony.TabSwitcher />
      </>
    );

    expect(view.textContent()).toContain('Pairing Ceremony');
    expect(view.textContent()).toContain('Awaiting Pair');

    view.press(view.findByTestId('pair-tab-scanner'));
    expect(mockRefs.setActiveTab).toHaveBeenCalledWith('scanner');

    view.press(view.findByTestId('pair-tab-myCode'));
    expect(mockRefs.setActiveTab).toHaveBeenCalledWith('myCode');

    view.unmount();
  });

  it('renders PairingMyCodeView with QR spinner overlay, invite actions, and conditional unpair', () => {
    mockRefs.ceremony = makeCeremonyState({ isRefreshing: true, isPaired: true });

    const view = renderComponent(<PairingCeremony.MyCodeView />);

    expect(view.findByTestId('qr-refresh-spinner')).not.toBeNull();
    expect(view.textContent()).toContain('12345 67890 12345 67890');

    view.press(view.findByTestId('pair-share-link-btn'));
    expect(mockRefs.shareInviteLink).toHaveBeenCalledTimes(1);

    view.press(view.findByTestId('pair-copy-link-btn'));
    expect(mockRefs.copyInviteLink).toHaveBeenCalledTimes(1);

    view.press(view.findByTestId('pair-unpair-btn'));
    expect(mockRefs.unpairDevice).toHaveBeenCalledTimes(1);

    view.unmount();
  });

  it('renders PairingScannerView permission, camera, remote import, rescan, and active bond states', () => {
    mockRefs.ceremony = makeCeremonyState({
      activeTab: 'scanner',
      hasCameraPermission: false,
      scanned: true,
    });

    const promptView = renderComponent(<PairingCeremony.ScannerView />);
    expect(promptView.textContent()).toContain('Enable Camera');
    promptView.press(promptView.findByTestId('pair-enable-camera-btn'));
    expect(mockRefs.requestCameraPermission).toHaveBeenCalledTimes(1);

    promptView.press(promptView.findByTestId('pair-import-photos-btn'));
    expect(mockRefs.importFromPhotos).toHaveBeenCalledTimes(1);

    promptView.press(promptView.findByTestId('pair-import-files-btn'));
    expect(mockRefs.importFromFiles).toHaveBeenCalledTimes(1);

    promptView.press(promptView.findByTestId('pair-import-paste-btn'));
    expect(mockRefs.pasteFromClipboard).toHaveBeenCalledTimes(1);

    promptView.press(promptView.findByTestId('pair-rescan-btn'));
    expect(mockRefs.resetScanner).toHaveBeenCalledTimes(1);
    promptView.unmount();

    mockRefs.ceremony = makeCeremonyState({
      activeTab: 'scanner',
      hasCameraPermission: true,
      isPaired: true,
      activePair: new Pair({
        id: 'pair-1',
        localDeviceId: 'dev-a',
        peerDeviceId: 'dev-peer-99',
        peerPublicKey: 'aa'.repeat(32),
        status: PairStatus.Active,
      }),
    });

    const pairedView = renderComponent(<PairingCeremony.ScannerView />);
    expect(pairedView.findAllByTag('ExpoCameraView')).toHaveLength(1);
    expect(pairedView.textContent()).toContain('Bond Verified & Active');
    expect(pairedView.textContent()).toContain('dev-peer-99');

    pairedView.press(pairedView.findByTestId('pair-scanner-unpair-btn'));
    expect(mockRefs.unpairDevice).toHaveBeenCalledTimes(1);
    pairedView.unmount();
  });
});
