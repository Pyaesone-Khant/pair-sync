import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert, Share } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCameraPermissions } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from 'expo-router';
import { Pair } from '@/domain/pairing/pair';
import {
  PairDeviceUseCase,
  PairingPayload,
} from '@/application/use-cases/pair-device.usecase';
import { getDatabaseClient } from '@/infrastructure/database/database-client';
import { getSignalingChannel } from '@/infrastructure/network/supabase-signaling-channel';
import {
  getDeviceKeyManager,
  getOrCreateLocalDeviceId,
} from '@/infrastructure/security/device-key-manager';
import { usePairStore } from '@/presentation/stores/pair-store';
import {
  buildPairingInviteUrl,
  computeCombinedSafetyNumber,
  isPairingPayloadStale,
} from '@/presentation/features/pairing/pairing-utils';
import { useRemoteQrImporter } from '@/presentation/features/pairing/useRemoteQrImporter';

/**
 * Active tab mode inside the Pairing Ceremony route.
 */
export type PairingTab = 'myCode' | 'scanner';

/**
 * Read-only derived state exposed by {@link PairingCeremonyProvider}.
 */
export interface PairingCeremonyState {
  activeTab: PairingTab;
  activePair: Pair | null;
  isPaired: boolean;
  inviteUrl: string;
  safetyNumber: string;
  isRefreshing: boolean;
  isImporting: boolean;
  scanned: boolean;
  hasCameraPermission: boolean;
}

/**
 * Action callbacks exposed by {@link PairingCeremonyProvider}.
 */
export interface PairingCeremonyActions {
  setActiveTab: (tab: PairingTab) => void;
  refreshPayload: (showToast?: boolean) => Promise<void>;
  shareInviteLink: () => Promise<void>;
  copyInviteLink: () => Promise<void>;
  unpairDevice: () => void;
  requestCameraPermission: () => Promise<void>;
  handleBarcodeScanned: (scan: { data: string }) => Promise<void>;
  resetScanner: () => void;
  importFromPhotos: () => Promise<void>;
  importFromFiles: () => Promise<void>;
  pasteFromClipboard: () => Promise<void>;
}

/**
 * Safe-area and layout metadata exposed by {@link PairingCeremonyProvider}.
 */
export interface PairingCeremonyMeta {
  bottomInset: number;
}

/**
 * Dependency-inverted contract consumed by Pairing Ceremony compound UI slots.
 */
export interface PairingCeremonyContextValue {
  state: PairingCeremonyState;
  actions: PairingCeremonyActions;
  meta: PairingCeremonyMeta;
}

const PairingContext = createContext<PairingCeremonyContextValue | null>(null);

/**
 * Orchestrates Ed25519 identity key initialization, QR payload generation/refresh locking,
 * Realtime handshake subscription, camera/remote QR scanning, and device unpairing.
 */
export function PairingCeremonyProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<PairingTab>('myCode');
  const [pairingPayload, setPairingPayload] = useState<PairingPayload | null>(null);
  const [safetyNumber, setSafetyNumber] = useState<string>('');
  const [scanned, setScanned] = useState(false);
  const [pairUseCase, setPairUseCase] = useState<PairDeviceUseCase | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const isRefreshingRef = useRef(false);
  const pairingPayloadRef = useRef<PairingPayload | null>(null);
  pairingPayloadRef.current = pairingPayload;

  const activePair = usePairStore((state) => state.activePair);
  const setPair = usePairStore((state) => state.setPair);
  const unpair = usePairStore((state) => state.unpair);
  const isPaired = Boolean(activePair);

  const [permission, requestCameraPermissionRaw] = useCameraPermissions();

  const refreshPayload = useCallback(
    async (showToast = false): Promise<void> => {
      if (!pairUseCase || isRefreshingRef.current) return;
      try {
        isRefreshingRef.current = true;
        setIsRefreshing(true);

        const [payload] = await Promise.all([
          pairUseCase.generatePairingPayload(),
          new Promise<void>((resolve) => setTimeout(resolve, 350)),
        ]);
        setPairingPayload(payload);

        const currentPair = await getDatabaseClient().getRepositories().pairRepo.getActivePair();
        setSafetyNumber(
          computeCombinedSafetyNumber(payload.publicKey, currentPair?.peerPublicKey)
        );

        if (showToast) {
          Alert.alert(
            'QR Code Refreshed',
            'Fresh cryptographic payload generated. Valid for 15 minutes.'
          );
        }
      } catch (err) {
        console.warn('[PairingScreen] Failed to refresh payload:', err);
      } finally {
        isRefreshingRef.current = false;
        setIsRefreshing(false);
      }
    },
    [pairUseCase]
  );

  // Initialize Ed25519 key pair & initial scannable QR payload on mount.
  useEffect(() => {
    let mounted = true;

    async function initKeysAndPayload(): Promise<void> {
      try {
        const localDeviceId = await getOrCreateLocalDeviceId();
        const keyManager = getDeviceKeyManager();
        const pairRepo = getDatabaseClient().getRepositories().pairRepo;
        const useCase = new PairDeviceUseCase(localDeviceId, keyManager, pairRepo);

        if (!mounted) return;
        setPairUseCase(useCase);

        const currentPair = await usePairStore.getState().loadPair();
        const payload = await useCase.generatePairingPayload();
        if (!mounted) return;

        setPairingPayload(payload);
        setSafetyNumber(
          computeCombinedSafetyNumber(payload.publicKey, currentPair?.peerPublicKey)
        );
      } catch (err) {
        console.warn('[PairingScreen] Error initializing cryptographic keys:', err);
      }
    }

    initKeysAndPayload();
    return () => {
      mounted = false;
    };
  }, []);

  // Refresh stale (>5 min) pairing payloads cleanly when returning to this tab.
  useFocusEffect(
    useCallback(() => {
      usePairStore.getState().loadPair();
      if (isPairingPayloadStale(pairingPayloadRef.current)) {
        refreshPayload(false);
      }
    }, [refreshPayload])
  );

  const handshakeDeviceId = pairingPayload?.deviceId ?? null;

  // Listen for incoming counterparty pairing handshakes over Supabase Realtime.
  useEffect(() => {
    if (isPaired || !pairUseCase || !handshakeDeviceId) return;

    const signaling = getSignalingChannel();
    const unsubscribe = signaling.listenForPairingHandshake(
      handshakeDeviceId,
      async (counterpartyPayloadString) => {
        try {
          const verifiedPair =
            await pairUseCase.processScannedPayload(counterpartyPayloadString);
          await setPair(verifiedPair);

          setSafetyNumber(
            computeCombinedSafetyNumber(
              pairingPayloadRef.current?.publicKey,
              verifiedPair.peerPublicKey
            )
          );

          Alert.alert(
            'Partner Scanned Your QR Code!',
            'Pair bond established successfully. Real-time location and messaging are now live!'
          );
        } catch (err) {
          console.warn('[PairingScreen] Failed to process incoming handshake:', err);
        }
      }
    );

    return () => {
      unsubscribe();
    };
  }, [isPaired, pairUseCase, handshakeDeviceId, setPair]);

  const handleBarcodeScanned = useCallback(
    async ({ data }: { data: string }): Promise<void> => {
      if (scanned || !pairUseCase) return;
      setScanned(true);

      try {
        const verifiedPair = await pairUseCase.processScannedPayload(data);
        await setPair(verifiedPair);

        const currentPayload = pairingPayloadRef.current;
        if (currentPayload?.publicKey) {
          setSafetyNumber(
            computeCombinedSafetyNumber(currentPayload.publicKey, verifiedPair.peerPublicKey)
          );
        }

        if (currentPayload) {
          const signaling = getSignalingChannel();
          await signaling.sendPairingHandshake(
            verifiedPair.peerDeviceId,
            JSON.stringify(currentPayload)
          );
        }

        Alert.alert(
          'Hardware Pairing Verified',
          'Partner identity verified via cryptographic signature scan. Pair bond established!'
        );
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Invalid QR code payload';
        Alert.alert('Scan Failed', msg, [
          {
            text: 'Scan Again',
            onPress: () => setScanned(false),
          },
        ]);
      }
    },
    [scanned, pairUseCase, setPair]
  );

  const onRemotePayloadDecoded = useCallback(
    async (data: string) => {
      await handleBarcodeScanned({ data });
    },
    [handleBarcodeScanned]
  );

  const {
    isImporting,
    importFromPhotos,
    importFromFiles,
    pasteFromClipboard,
  } = useRemoteQrImporter({ onPayloadDecoded: onRemotePayloadDecoded });

  const shareInviteLink = useCallback(async (): Promise<void> => {
    try {
      const link = buildPairingInviteUrl(pairingPayload, 'pairsync://pair/invite');
      await Share.share({
        title: 'PairSync Secure Peer Invite',
        message: `Join my private 1-to-1 sync on PairSync: ${link}`,
        url: link,
      });
    } catch (err) {
      console.warn('[PairingScreen] Share invite failed:', err);
    }
  }, [pairingPayload]);

  const copyInviteLink = useCallback(async (): Promise<void> => {
    try {
      const link = buildPairingInviteUrl(pairingPayload);
      if (!link) return;
      await Clipboard.setStringAsync(link);
      Alert.alert(
        'Invite Link Copied!',
        'Pairing invite link copied to clipboard. Send it to your partner via chat or email.'
      );
    } catch (err) {
      console.warn('[PairingScreen] Copy invite link failed:', err);
    }
  }, [pairingPayload]);

  const unpairDevice = useCallback(() => {
    Alert.alert(
      'Unpair Partner',
      'Are you sure you want to remove this pair bond? Both devices will stop sharing real-time location, safe places alerts, and encrypted chat.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unpair',
          style: 'destructive',
          onPress: async () => {
            try {
              await unpair();
              setScanned(false);
              setSafetyNumber(computeCombinedSafetyNumber(pairingPayloadRef.current?.publicKey));
              Alert.alert('Device Unpaired', 'You are ready to pair with a new partner.');
            } catch (err) {
              console.warn('[PairingScreen] Unpair failed:', err);
            }
          },
        },
      ]
    );
  }, [unpair]);

  const requestCameraPermission = useCallback(async (): Promise<void> => {
    await requestCameraPermissionRaw();
  }, [requestCameraPermissionRaw]);

  const resetScanner = useCallback(() => {
    setScanned(false);
  }, []);

  const inviteUrl = useMemo(() => buildPairingInviteUrl(pairingPayload), [pairingPayload]);

  const value = useMemo<PairingCeremonyContextValue>(
    () => ({
      state: {
        activeTab,
        activePair,
        isPaired,
        inviteUrl,
        safetyNumber,
        isRefreshing,
        isImporting,
        scanned,
        hasCameraPermission: Boolean(permission?.granted),
      },
      actions: {
        setActiveTab,
        refreshPayload,
        shareInviteLink,
        copyInviteLink,
        unpairDevice,
        requestCameraPermission,
        handleBarcodeScanned,
        resetScanner,
        importFromPhotos,
        importFromFiles,
        pasteFromClipboard,
      },
      meta: {
        bottomInset: insets.bottom,
      },
    }),
    [
      activeTab,
      activePair,
      isPaired,
      inviteUrl,
      safetyNumber,
      isRefreshing,
      isImporting,
      scanned,
      permission?.granted,
      refreshPayload,
      shareInviteLink,
      copyInviteLink,
      unpairDevice,
      requestCameraPermission,
      handleBarcodeScanned,
      resetScanner,
      importFromPhotos,
      importFromFiles,
      pasteFromClipboard,
      insets.bottom,
    ]
  );

  return <PairingContext value={value}>{children}</PairingContext>;
}

/**
 * Reads Pairing Ceremony state, actions, and layout metadata from the nearest {@link PairingCeremonyProvider}.
 */
export function usePairingCeremony(): PairingCeremonyContextValue {
  const context = use(PairingContext);
  if (!context) {
    throw new Error('usePairingCeremony must be used within a PairingCeremony.Provider');
  }
  return context;
}
