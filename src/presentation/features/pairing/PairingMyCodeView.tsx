import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { QRCodeDisplay } from '@/presentation/components/QRCodeDisplay';
import { usePairingCeremony } from '@/presentation/features/pairing/PairingContext';

/**
 * Local QR presentation tab featuring pull-to-refresh payload rotation, spinner overlay,
 * Signal-style Safety Number fingerprint, remote invite actions, and conditional Unpair button.
 */
export function PairingMyCodeView() {
  const { state, actions, meta } = usePairingCeremony();

  const handleRefresh = useCallback(() => {
    actions.refreshPayload(false);
  }, [actions]);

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
      showsVerticalScrollIndicator={false}
      alwaysBounceVertical
      refreshControl={
        <RefreshControl
          refreshing={state.isRefreshing}
          onRefresh={handleRefresh}
          tintColor={DesignTokens.colors.accentCyan}
          colors={[DesignTokens.colors.accentCyan]}
        />
      }>
      <View style={styles.codeContainer}>
        <View style={styles.qrCard}>
          <Text style={styles.qrLabel}>Pairing QR Code</Text>
          <View style={styles.qrWhiteTile}>
            {state.inviteUrl ? (
              <QRCodeDisplay value={state.inviteUrl} size={196} />
            ) : (
              <ActivityIndicator size="large" color={DesignTokens.colors.accentCyan} />
            )}
            {state.isRefreshing && state.inviteUrl ? (
              <View style={styles.qrLoadingOverlay} testID="qr-refresh-spinner">
                <ActivityIndicator size="large" color={DesignTokens.colors.accentCyan} />
              </View>
            ) : null}
          </View>
          <Text style={styles.qrExpiryHint}>Pull down to refresh QR • Valid for 15 minutes</Text>
        </View>

        <View style={styles.safetyCard}>
          <View style={styles.safetyHeaderRow}>
            <Ionicons
              name="shield-checkmark-outline"
              size={14}
              color={DesignTokens.colors.accentEmerald}
            />
            <Text style={styles.safetyLabel}>Safety Number</Text>
          </View>
          <Text style={styles.safetyNumber}>{state.safetyNumber || 'Generating...'}</Text>
        </View>

        <View style={styles.shareButtonsContainer}>
          <TouchableOpacity
            testID="pair-share-link-btn"
            style={styles.copyLinkBtn}
            onPress={actions.shareInviteLink}>
            <Ionicons name="share-social-outline" size={16} color={DesignTokens.colors.bgPrimary} />
            <Text style={styles.copyLinkText}>Share Invite Link</Text>
          </TouchableOpacity>

          <TouchableOpacity
            testID="pair-copy-link-btn"
            style={styles.copySecondaryBtn}
            onPress={actions.copyInviteLink}
            activeOpacity={0.75}>
            <Ionicons name="copy-outline" size={16} color={DesignTokens.colors.accentCyan} />
            <Text style={styles.copySecondaryBtnText}>Copy Link</Text>
          </TouchableOpacity>
        </View>

        {state.isPaired ? (
          <TouchableOpacity
            testID="pair-unpair-btn"
            style={styles.unpairBtn}
            onPress={actions.unpairDevice}
            activeOpacity={0.8}>
            <Ionicons name="link-outline" size={16} color={DesignTokens.colors.accentDanger} />
            <Text style={styles.unpairBtnText}>Unpair Device</Text>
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
  codeContainer: {
    alignItems: 'center',
  },
  qrCard: {
    width: '100%',
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.xl,
    padding: DesignTokens.spacing.xxl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    marginBottom: DesignTokens.spacing.base,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  qrWhiteTile: {
    backgroundColor: DesignTokens.colors.white,
    borderRadius: DesignTokens.radii.card,
    padding: DesignTokens.spacing.base,
    width: 220,
    height: 220,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: DesignTokens.spacing.compact,
    shadowColor: DesignTokens.colors.accentCyan,
    shadowOpacity: 0.2,
    shadowRadius: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  qrLoadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: DesignTokens.colors.overlayDark,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: DesignTokens.radii.card,
  },
  qrLabel: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.bodyLg,
    fontWeight: DesignTokens.typography.weights.bold,
    letterSpacing: -0.3,
  },
  qrExpiryHint: {
    color: DesignTokens.colors.textMuted,
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.regular,
    marginTop: DesignTokens.spacing.sm,
    textAlign: 'center',
  },
  safetyCard: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.xl,
    padding: DesignTokens.spacing.xl,
    width: '100%',
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    alignItems: 'center',
    marginBottom: DesignTokens.spacing.lg,
  },
  safetyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.sm,
    marginBottom: DesignTokens.spacing.xs,
  },
  safetyLabel: {
    color: DesignTokens.colors.textSecondary,
    fontSize: DesignTokens.typography.badge.fontSize,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: DesignTokens.typography.weights.semibold,
  },
  safetyNumber: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.cardTitle,
    fontWeight: DesignTokens.typography.weights.bold,
    letterSpacing: 1.5,
    marginVertical: DesignTokens.spacing.sm,
    fontVariant: ['tabular-nums'],
  },
  shareButtonsContainer: {
    width: '100%',
    flexDirection: 'row',
    gap: DesignTokens.spacing.compact,
    marginTop: DesignTokens.spacing.xs,
  },
  copyLinkBtn: {
    flex: 1,
    backgroundColor: DesignTokens.colors.accentCyan,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.sm,
    paddingVertical: DesignTokens.spacing.base,
    borderRadius: DesignTokens.radii.base,
    shadowColor: DesignTokens.colors.accentCyan,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  copyLinkText: {
    color: DesignTokens.colors.bgPrimary,
    ...DesignTokens.typography.captionBold,
    fontWeight: DesignTokens.typography.weights.bold,
  },
  copySecondaryBtn: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgElevated,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.sm,
    paddingVertical: DesignTokens.spacing.base,
    borderRadius: DesignTokens.radii.base,
    borderWidth: 1,
    borderColor: DesignTokens.colors.accentCyan,
  },
  copySecondaryBtnText: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.captionBold,
    fontWeight: DesignTokens.typography.weights.bold,
  },
  unpairBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.md,
    width: '100%',
    paddingVertical: DesignTokens.spacing.base,
    borderRadius: DesignTokens.radii.base,
    borderWidth: 1,
    borderColor: DesignTokens.colors.dangerBorderStrong,
    backgroundColor: DesignTokens.colors.dangerTintSubtle,
    marginTop: DesignTokens.spacing.compact,
  },
  unpairBtnText: {
    color: DesignTokens.colors.accentDanger,
    ...DesignTokens.typography.label,
  },
});
