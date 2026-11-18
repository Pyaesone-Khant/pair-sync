import React from 'react';
import {
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { formatCompactCoordinate } from '@/application/services/location-share-resolver';
import { useChatView } from '@/presentation/features/chat/ChatContext';

/**
 * Themed choice sheet displayed when tapping a shared location card in Chat,
 * letting users inspect the spot inside Pair Sync's Radar tab or launch directions in Maps.
 */
export function LocationCardActionModal() {
  const { state, actions } = useChatView();
  const target = state.selectedLocationCard;

  if (!target) {
    return null;
  }

  const mapsTitle = Platform.OS === 'ios' ? 'Open in Apple Maps' : 'Open in Google Maps';

  return (
    <Modal
      visible={Boolean(target)}
      animationType="fade"
      transparent
      onRequestClose={actions.closeLocationCardActions}>
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={actions.closeLocationCardActions}>
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryIconBox}>
              <Ionicons
                name={(target.placeIcon as keyof typeof Ionicons.glyphMap) || 'location'}
                size={20}
                color={DesignTokens.colors.accentCyan}
              />
            </View>
            <View style={styles.summaryTextCol}>
              <Text style={styles.titleText} numberOfLines={1}>
                {target.title}
              </Text>
              <Text style={styles.subtitleText} numberOfLines={2}>
                {target.subtitle || formatCompactCoordinate(target)}
              </Text>
              {target.note ? (
                <Text style={styles.notePreviewText} numberOfLines={2}>
                  &ldquo;{target.note}&rdquo;
                </Text>
              ) : null}
            </View>
          </View>

          <TouchableOpacity
            testID="location-action-radar"
            style={styles.actionRow}
            onPress={actions.viewLocationOnRadar}
            activeOpacity={0.8}
            accessibilityLabel="View on Radar">
            <View style={[styles.actionIconBox, styles.radarIconBox]}>
              <Ionicons name="radio-outline" size={18} color={DesignTokens.colors.accentCyan} />
            </View>
            <View style={styles.actionTextCol}>
              <Text style={styles.actionTitle}>View on Radar</Text>
              <Text style={styles.actionSubtitle}>Focus this pin on the live Pair Sync map</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={DesignTokens.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            testID="location-action-maps"
            style={styles.actionRow}
            onPress={actions.openLocationInExternalMaps}
            activeOpacity={0.8}
            accessibilityLabel={mapsTitle}>
            <View style={[styles.actionIconBox, styles.mapsIconBox]}>
              <Ionicons name="map-outline" size={18} color={DesignTokens.colors.accentEmerald} />
            </View>
            <View style={styles.actionTextCol}>
              <Text style={styles.actionTitle}>{mapsTitle}</Text>
              <Text style={styles.actionSubtitle}>Open native directions and navigation</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={DesignTokens.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={actions.closeLocationCardActions}
            activeOpacity={0.8}
            accessibilityLabel="Cancel">
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: DesignTokens.colors.scrim,
    justifyContent: 'flex-end',
    paddingHorizontal: DesignTokens.spacing.lg,
    paddingBottom: 24,
  },
  sheet: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.modal,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    padding: DesignTokens.spacing.xl,
    gap: DesignTokens.spacing.base,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.base,
    paddingBottom: DesignTokens.spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: DesignTokens.colors.borderSubtle,
  },
  summaryIconBox: {
    width: 42,
    height: 42,
    borderRadius: DesignTokens.radii.base,
    backgroundColor: DesignTokens.colors.cyanTint,
    borderWidth: 1,
    borderColor: DesignTokens.colors.cyanBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTextCol: {
    flex: 1,
    gap: 2,
  },
  titleText: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.bodyLg,
  },
  subtitleText: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.meta,
  },
  notePreviewText: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.meta,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.base,
    backgroundColor: DesignTokens.colors.bgPrimary,
    borderRadius: DesignTokens.radii.card,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    paddingHorizontal: DesignTokens.spacing.lg,
    paddingVertical: DesignTokens.spacing.base,
  },
  actionIconBox: {
    width: 36,
    height: 36,
    borderRadius: DesignTokens.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarIconBox: {
    backgroundColor: DesignTokens.colors.cyanTint,
  },
  mapsIconBox: {
    backgroundColor: DesignTokens.colors.emeraldTint,
  },
  actionTextCol: {
    flex: 1,
    gap: 2,
  },
  actionTitle: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.bodyBold,
  },
  actionSubtitle: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.meta,
  },
  cancelBtn: {
    marginTop: DesignTokens.spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: DesignTokens.spacing.base,
    borderRadius: DesignTokens.radii.card,
    backgroundColor: DesignTokens.colors.bgElevated,
  },
  cancelText: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.button,
  },
});
