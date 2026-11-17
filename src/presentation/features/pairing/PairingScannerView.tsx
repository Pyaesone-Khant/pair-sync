import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { CameraView } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { usePairingCeremony } from '@/presentation/features/pairing/PairingContext';

const VIEWFINDER_CORNERS: ViewStyle[] = [
  { top: DesignTokens.spacing.base, left: DesignTokens.spacing.base, borderTopWidth: 3, borderLeftWidth: 3 },
  { top: DesignTokens.spacing.base, right: DesignTokens.spacing.base, borderTopWidth: 3, borderRightWidth: 3 },
  { bottom: DesignTokens.spacing.base, left: DesignTokens.spacing.base, borderBottomWidth: 3, borderLeftWidth: 3 },
  { bottom: DesignTokens.spacing.base, right: DesignTokens.spacing.base, borderBottomWidth: 3, borderRightWidth: 3 },
];

/**
 * Camera viewfinder and asynchronous remote QR import tab for scanning partner invites.
 */
export function PairingScannerView() {
  const { state, actions, meta } = usePairingCeremony();

  const remoteImportActions = useMemo<
    Array<{
      id: string;
      label: string;
      icon: keyof typeof Ionicons.glyphMap;
      onPress: () => void;
    }>
  >(
    () => [
      { id: 'photos', label: 'Photos', icon: 'images-outline', onPress: actions.importFromPhotos },
      { id: 'files', label: 'Files', icon: 'folder-open-outline', onPress: actions.importFromFiles },
      {
        id: 'paste',
        label: 'Paste',
        icon: 'clipboard-outline',
        onPress: actions.pasteFromClipboard,
      },
    ],
    [actions.importFromPhotos, actions.importFromFiles, actions.pasteFromClipboard]
  );

  return (
    <ScrollView
      contentContainerStyle={[
        styles.scrollContent,
        {
          paddingBottom: Math.max(
            meta.bottomInset + DesignTokens.spacing.xl,
            DesignTokens.spacing.xxxl
          ),
        },
      ]}
      showsVerticalScrollIndicator={false}>
      <View style={styles.scannerContainer}>
        <View style={styles.viewfinderCard}>
          <View style={styles.viewfinderBox}>
            {state.hasCameraPermission ? (
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={state.scanned ? undefined : actions.handleBarcodeScanned}
              />
            ) : (
              <View style={styles.permissionPrompt}>
                <Ionicons name="camera-outline" size={40} color={DesignTokens.colors.textMuted} />
                <Text style={styles.permissionText}>
                  Camera access required to scan partner QR code
                </Text>
                <TouchableOpacity
                  testID="pair-enable-camera-btn"
                  style={styles.permissionBtn}
                  onPress={actions.requestCameraPermission}>
                  <Text style={styles.permissionBtnText}>Enable Camera</Text>
                </TouchableOpacity>
              </View>
            )}

            {VIEWFINDER_CORNERS.map((cornerStyle, index) => (
              <View key={index} style={[styles.viewfinderCornerBase, cornerStyle]} />
            ))}

            {state.hasCameraPermission ? (
              <Ionicons
                name="scan-outline"
                size={48}
                color={DesignTokens.colors.cyanBorderStrong}
              />
            ) : null}
          </View>
        </View>

        <View style={styles.remotePairingCard}>
          <View style={styles.remoteHeaderRow}>
            <Ionicons
              name="cloud-download-outline"
              size={16}
              color={DesignTokens.colors.accentCyan}
            />
            <Text style={styles.remoteTitle}>Remote Pairing (Not Together)</Text>
          </View>
          <Text style={styles.remoteSubtitle}>
            Import a shared QR screenshot from Photos/Files or paste a pairing link sent by your
            partner.
          </Text>

          <View style={styles.importButtonsRow}>
            {remoteImportActions.map((item) => (
              <TouchableOpacity
                key={item.id}
                testID={`pair-import-${item.id}-btn`}
                style={styles.importBtn}
                onPress={item.onPress}
                disabled={state.isImporting}
                activeOpacity={0.75}>
                <Ionicons name={item.icon} size={17} color={DesignTokens.colors.accentCyan} />
                <Text style={styles.importBtnText}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {state.isImporting ? (
            <View style={styles.importingOverlay}>
              <ActivityIndicator size="small" color={DesignTokens.colors.accentCyan} />
              <Text style={styles.importingText}>Decoding QR code from image...</Text>
            </View>
          ) : null}
        </View>

        {state.isPaired ? (
          <View style={styles.pairedCard}>
            <View style={styles.pairedRow}>
              <Ionicons
                name="checkmark-circle"
                size={20}
                color={DesignTokens.colors.accentEmerald}
              />
              <View style={styles.pairedTextCol}>
                <Text style={styles.pairedTitle}>Bond Verified & Active</Text>
                <Text style={styles.pairedSubtitle}>
                  Paired with {state.activePair?.peerDeviceId ?? 'Remote Partner'}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              testID="pair-scanner-unpair-btn"
              style={styles.unpairSecondaryBtn}
              onPress={actions.unpairDevice}
              activeOpacity={0.8}>
              <Ionicons name="trash-outline" size={15} color={DesignTokens.colors.accentDanger} />
              <Text style={styles.unpairSecondaryBtnText}>Unpair Partner</Text>
            </TouchableOpacity>
          </View>
        ) : state.scanned ? (
          <TouchableOpacity
            testID="pair-rescan-btn"
            style={styles.rescanBtn}
            onPress={actions.resetScanner}
            activeOpacity={0.8}>
            <Ionicons name="refresh-outline" size={16} color={DesignTokens.colors.accentCyan} />
            <Text style={styles.rescanBtnText}>Scan Again</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: DesignTokens.spacing.xl,
    paddingBottom: DesignTokens.spacing.xxl,
  },
  scannerContainer: {
    alignItems: 'center',
  },
  viewfinderCard: {
    width: '100%',
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.xl,
    padding: DesignTokens.spacing.xxl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    marginBottom: DesignTokens.spacing.xl,
  },
  viewfinderBox: {
    width: 250,
    height: 250,
    backgroundColor: DesignTokens.colors.bgPrimary,
    borderRadius: DesignTokens.radii.card,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
  },
  permissionPrompt: {
    alignItems: 'center',
    paddingHorizontal: DesignTokens.spacing.xxl,
    gap: DesignTokens.spacing.md,
  },
  permissionText: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.screenSubtitle,
    textAlign: 'center',
    lineHeight: 16,
  },
  permissionBtn: {
    backgroundColor: DesignTokens.colors.bgElevated,
    paddingHorizontal: DesignTokens.spacing.lg,
    paddingVertical: 7,
    borderRadius: DesignTokens.radii.sm,
    borderWidth: 1,
    borderColor: DesignTokens.colors.accentCyan,
    marginTop: DesignTokens.spacing.xs,
  },
  permissionBtnText: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.metaBold,
  },
  viewfinderCornerBase: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: DesignTokens.colors.accentCyan,
  },
  remotePairingCard: {
    width: '100%',
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.xl,
    padding: DesignTokens.spacing.xl,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    marginBottom: DesignTokens.spacing.xl,
  },
  remoteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
    marginBottom: DesignTokens.spacing.sm,
  },
  remoteTitle: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.button,
    letterSpacing: -0.2,
  },
  remoteSubtitle: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.screenSubtitle,
    lineHeight: 17,
    marginBottom: DesignTokens.spacing.lg,
  },
  importButtonsRow: {
    flexDirection: 'row',
    gap: DesignTokens.spacing.compact,
    width: '100%',
  },
  importBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.sm,
    backgroundColor: DesignTokens.colors.bgElevated,
    paddingVertical: 11,
    borderRadius: DesignTokens.radii.md,
    borderWidth: 1,
    borderColor: DesignTokens.colors.cyanBorder,
  },
  importBtnText: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.captionBold,
  },
  importingOverlay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.md,
    marginTop: DesignTokens.spacing.base,
    paddingVertical: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.cyanTintSubtle,
    borderRadius: DesignTokens.radii.sm,
  },
  importingText: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.meta,
  },
  pairedCard: {
    width: '100%',
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.card,
    padding: DesignTokens.spacing.card,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    gap: DesignTokens.spacing.lg,
  },
  pairedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.base,
  },
  pairedTextCol: {
    flex: 1,
  },
  pairedTitle: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.bodyBold,
  },
  pairedSubtitle: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.screenSubtitle,
    marginTop: DesignTokens.spacing.xxs,
  },
  unpairSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.sm,
    paddingVertical: DesignTokens.spacing.compact,
    borderRadius: DesignTokens.radii.md,
    backgroundColor: DesignTokens.colors.dangerTintLight,
    borderWidth: 1,
    borderColor: DesignTokens.colors.dangerBorder,
  },
  unpairSecondaryBtnText: {
    color: DesignTokens.colors.accentDanger,
    ...DesignTokens.typography.captionBold,
  },
  rescanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.md,
    width: '100%',
    paddingVertical: DesignTokens.spacing.base,
    borderRadius: DesignTokens.radii.base,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1,
    borderColor: DesignTokens.colors.accentCyan,
  },
  rescanBtnText: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.label,
  },
});
