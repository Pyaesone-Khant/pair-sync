import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DesignTokens } from '@/constants/theme';

const GEOFENCE_RADIUS_PRESETS = [50, 100, 150, 250, 500] as const;

/**
 * Props for {@link PlaceRadiusSelector}.
 */
export interface PlaceRadiusSelectorProps {
  radiusMeters: number;
  onSelectRadius: (radiusMeters: number) => void;
}

/**
 * Preset perimeter radius selector pill row (`50m` to `500m`) for configuring Safe Place geofences.
 */
export const PlaceRadiusSelector = memo(function PlaceRadiusSelector({
  radiusMeters,
  onSelectRadius,
}: PlaceRadiusSelectorProps) {
  return (
    <>
      <Text style={styles.inputLabel}>Geofence Radius ({radiusMeters}m)</Text>
      <View style={styles.radiusRow}>
        {GEOFENCE_RADIUS_PRESETS.map((radius) => {
          const isActive = radiusMeters === radius;
          return (
            <TouchableOpacity
              key={radius}
              style={[styles.radiusBtn, isActive && styles.radiusBtnActive]}
              onPress={() => onSelectRadius(radius)}
              accessibilityLabel={`Set radius ${radius}m`}>
              <Text style={[styles.radiusBtnText, isActive && styles.radiusBtnTextActive]}>
                {radius}m
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </>
  );
});

const styles = StyleSheet.create({
  inputLabel: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.sectionLabel,
    marginTop: DesignTokens.spacing.compact,
    marginBottom: DesignTokens.spacing.sm,
  },
  radiusRow: {
    flexDirection: 'row',
    gap: DesignTokens.spacing.md,
  },
  radiusBtn: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
    paddingVertical: DesignTokens.spacing.compact,
    borderRadius: DesignTokens.radii.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
  },
  radiusBtnActive: {
    backgroundColor: DesignTokens.colors.accentCyan,
    borderColor: DesignTokens.colors.accentCyan,
  },
  radiusBtnText: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.metaBold,
  },
  radiusBtnTextActive: {
    color: DesignTokens.colors.bgPrimary,
  },
});
