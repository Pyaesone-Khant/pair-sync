import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { scanFromURLAsync } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { isValidPairingImportPayload } from '@/presentation/features/pairing/pairing-utils';

/**
 * Options for {@link useRemoteQrImporter}.
 */
export interface UseRemoteQrImporterOptions {
  onPayloadDecoded: (rawPayload: string) => Promise<void>;
}

/**
 * Contract exposed by {@link useRemoteQrImporter} for remote QR code and clipboard imports.
 */
export interface RemoteQrImporterResult {
  isImporting: boolean;
  importFromPhotos: () => Promise<void>;
  importFromFiles: () => Promise<void>;
  pasteFromClipboard: () => Promise<void>;
}

/**
 * Coordinates image picker, document picker, QR image decoding, and clipboard link validation
 * for asynchronous remote pairing.
 */
export function useRemoteQrImporter({
  onPayloadDecoded,
}: UseRemoteQrImporterOptions): RemoteQrImporterResult {
  const [isImporting, setIsImporting] = useState(false);

  const runImageImport = useCallback(
    async (params: {
      pickAssetUri: () => Promise<string | null>;
      notFoundMessage: string;
      errorTitle: string;
      fallbackErrorMessage: string;
      logLabel: string;
    }): Promise<void> => {
      try {
        setIsImporting(true);
        const uri = await params.pickAssetUri();
        if (!uri) {
          return;
        }

        const scannedCodes = await scanFromURLAsync(uri, ['qr']);
        const firstCode = scannedCodes?.[0]?.data;
        if (!firstCode) {
          Alert.alert('No QR Code Detected', params.notFoundMessage);
          return;
        }

        await onPayloadDecoded(firstCode);
      } catch (err: unknown) {
        console.warn(`[PairingScreen] ${params.logLabel}:`, err);
        const msg = err instanceof Error ? err.message : params.fallbackErrorMessage;
        Alert.alert(params.errorTitle, msg);
      } finally {
        setIsImporting(false);
      }
    },
    [onPayloadDecoded]
  );

  const importFromPhotos = useCallback(async (): Promise<void> => {
    await runImageImport({
      pickAssetUri: async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: false,
          quality: 1,
        });
        if (result.canceled || !result.assets || result.assets.length === 0) {
          return null;
        }
        return result.assets[0]?.uri ?? null;
      },
      notFoundMessage:
        "Could not find a readable QR code in the selected photo. Please make sure the screenshot or photo clearly displays your partner's PairSync QR code.",
      errorTitle: 'Photo Scan Failed',
      fallbackErrorMessage: 'Failed to scan image',
      logLabel: 'Photo import scan error',
    });
  }, [runImageImport]);

  const importFromFiles = useCallback(async (): Promise<void> => {
    await runImageImport({
      pickAssetUri: async () => {
        const result = await DocumentPicker.getDocumentAsync({
          type: ['image/*'],
          copyToCacheDirectory: true,
        });
        if (result.canceled || !result.assets || result.assets.length === 0) {
          return null;
        }
        return result.assets[0]?.uri ?? null;
      },
      notFoundMessage:
        'Could not find a readable QR code in the selected file. Please ensure the image contains a clear PairSync QR code.',
      errorTitle: 'File Scan Failed',
      fallbackErrorMessage: 'Failed to scan file',
      logLabel: 'File import scan error',
    });
  }, [runImageImport]);

  const pasteFromClipboard = useCallback(async (): Promise<void> => {
    try {
      const text = await Clipboard.getStringAsync();
      if (!text || text.trim().length === 0) {
        Alert.alert(
          'Clipboard Empty',
          'No pairing link or code was found in your clipboard.'
        );
        return;
      }

      const trimmed = text.trim();
      if (!isValidPairingImportPayload(trimmed)) {
        Alert.alert(
          'Invalid Pairing Content',
          'The clipboard content does not look like a valid PairSync pairing link or payload.'
        );
        return;
      }

      await onPayloadDecoded(trimmed);
    } catch (err: unknown) {
      console.warn('[PairingScreen] Clipboard paste error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to parse clipboard data';
      Alert.alert('Paste Failed', msg);
    }
  }, [onPayloadDecoded]);

  return {
    isImporting,
    importFromPhotos,
    importFromFiles,
    pasteFromClipboard,
  };
}
