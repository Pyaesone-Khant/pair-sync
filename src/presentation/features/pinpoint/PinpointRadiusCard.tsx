import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';

const RADIUS_OPTIONS = [50, 100, 150, 250, 500];

export interface PinpointRadiusCardProps {
  bottomOffset: number;
  radiusMeters: number;
  onSelectRadius: (radius: number) => void;
  onConfirm: () => void;
}

/**
 * Floating bottom geofence radius selector and confirmation card for Pinpoint mode.
 */
export const PinpointRadiusCard: React.FC<PinpointRadiusCardProps> = ({
  bottomOffset,
  radiusMeters,
  onSelectRadius,
  onConfirm,
}) => {
  return (
    <View style={[styles.bottomCard, { bottom: bottomOffset }]}>
      <View style={styles.radiusHeaderRow}>
        <View style={styles.radiusTitleLeft}>
          <Ionicons name="radio-outline" size={16} color={DesignTokens.colors.accentCyan} />
          <Text style={styles.radiusTitle}>Geofence Radius</Text>
        </View>
        <Text style={styles.radiusValueText}>{radiusMeters} meters</Text>
      </View>

      <View style={styles.radiusChipsRow}>
        {RADIUS_OPTIONS.map((r) => {
          const isSelected = radiusMeters === r;
          return (
            <TouchableOpacity
              key={r}
              style={[styles.radiusChip, isSelected && styles.radiusChipActive]}
              onPress={() => onSelectRadius(r)}
              activeOpacity={0.7}
              accessibilityLabel={`Set radius ${r} meters`}>
              <Text
                style={[
                  styles.radiusChipText,
                  isSelected && styles.radiusChipTextActive,
                ]}>
                {r}m
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {GESTURE_GUIDE_ROW}

      <TouchableOpacity
        style={styles.primaryConfirmBtn}
        onPress={onConfirm}
        activeOpacity={0.8}
        accessibilityLabel="Confirm Geofence Perimeter">
        <Ionicons name="shield-checkmark" size={18} color={DesignTokens.colors.bgPrimary} />
        <Text style={styles.primaryConfirmBtnText}>Confirm Geofence Perimeter</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  bottomCard: {
    position: 'absolute',
    left: DesignTokens.spacing.xl,
    right: DesignTokens.spacing.xl,
    backgroundColor: DesignTokens.colors.overlayFloatingStrong,
    borderRadius: DesignTokens.radii.modal,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    padding: DesignTokens.spacing.xl,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 10,
  },
  radiusHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: DesignTokens.spacing.base,
  },
  radiusTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.sm,
  },
  radiusTitle: {
    ...DesignTokens.typography.label,
    color: DesignTokens.colors.textPrimary,
  },
  radiusValueText: {
    ...DesignTokens.typography.button,
    color: DesignTokens.colors.accentCyan,
  },
  radiusChipsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: DesignTokens.spacing.md,
    marginBottom: DesignTokens.spacing.base,
  },
  radiusChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderRadius: DesignTokens.radii.base,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
  },
  radiusChipActive: {
    backgroundColor: DesignTokens.colors.accentCyan,
    borderColor: DesignTokens.colors.accentCyan,
  },
  radiusChipText: {
    ...DesignTokens.typography.captionBold,
    color: DesignTokens.colors.textSecondary,
  },
  radiusChipTextActive: {
    color: DesignTokens.colors.bgPrimary,
    fontWeight: DesignTokens.typography.weights.bold,
  },
  guideRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
    paddingVertical: DesignTokens.spacing.sm,
    marginBottom: DesignTokens.spacing.base,
  },
  guideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
  },
  guideText: {
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.medium,
    color: DesignTokens.colors.textSecondary,
  },
  guideDivider: {
    ...DesignTokens.typography.micro,
    fontWeight: DesignTokens.typography.weights.regular,
    color: DesignTokens.colors.textDim,
  },
  primaryConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.accentCyan,
    paddingVertical: DesignTokens.spacing.lg,
    borderRadius: DesignTokens.radii.card,
    shadowColor: DesignTokens.colors.accentCyan,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  primaryConfirmBtnText: {
    ...DesignTokens.typography.bodyBold,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.bgPrimary,
  },
});

const GESTURE_GUIDE_ROW = (
  <View style={styles.guideRow}>
    <View style={styles.guideItem}>
      <Ionicons name="finger-print-outline" size={13} color={DesignTokens.colors.textSecondary} />
      <Text style={styles.guideText}>Tap to place</Text>
    </View>
    <Text style={styles.guideDivider}>•</Text>
    <View style={styles.guideItem}>
      <Ionicons name="move" size={13} color={DesignTokens.colors.textSecondary} />
      <Text style={styles.guideText}>Drag pin</Text>
    </View>
    <Text style={styles.guideDivider}>•</Text>
    <View style={styles.guideItem}>
      <Ionicons name="expand-outline" size={13} color={DesignTokens.colors.textSecondary} />
      <Text style={styles.guideText}>Pinch to zoom</Text>
    </View>
  </View>
);
