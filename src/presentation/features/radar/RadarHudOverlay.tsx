import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { useRadarView } from '@/presentation/features/radar/RadarContext';

interface HudControlSpec {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  accessibilityLabel: string;
  onPress: () => void;
}

/**
 * Renders the floating PairSync branding pill, live tracking mode indicator,
 * and right-side map camera/Safe Places control buttons.
 */
export function RadarHudOverlay() {
  const { state, actions } = useRadarView();

  const controlButtons = useMemo<HudControlSpec[]>(() => {
    const items: HudControlSpec[] = [
      {
        id: 'fit-both',
        icon: 'scan-outline',
        color: DesignTokens.colors.accentCyan,
        accessibilityLabel: 'Fit peers in view',
        onPress: actions.fitBothInView,
      },
    ];

    if (state.hasPartnerCoordinate) {
      items.push({
        id: 'center-partner',
        icon: 'heart',
        color: DesignTokens.colors.accentRose,
        accessibilityLabel: 'Center on partner',
        onPress: actions.centerOnPartner,
      });
    }

    items.push(
      {
        id: 'center-me',
        icon: 'navigate',
        color: DesignTokens.colors.accentCyan,
        accessibilityLabel: 'Center on my location',
        onPress: actions.centerOnMe,
      },
      {
        id: 'safe-places',
        icon: 'shield-checkmark-outline',
        color: DesignTokens.colors.accentEmerald,
        accessibilityLabel: 'Manage Safe Places',
        onPress: actions.openPlaces,
      }
    );

    return items;
  }, [
    state.hasPartnerCoordinate,
    actions.fitBothInView,
    actions.centerOnPartner,
    actions.centerOnMe,
    actions.openPlaces,
  ]);

  return (
    <>
      <SafeAreaView edges={['top']} style={styles.topOverlayContainer} pointerEvents="box-none">
        <View style={styles.topHeader} pointerEvents="box-none">
          <View style={styles.brandFloatingBadge}>
            <Text style={styles.brandTitle}>PairSync</Text>
          </View>

          <View style={styles.modePill}>
            <Text style={styles.modePillLabel}>Mode:</Text>
            <Text style={styles.modePillValue}>{state.currentMode}</Text>
          </View>
        </View>
      </SafeAreaView>

      <View style={styles.floatingControls}>
        {controlButtons.map((control) => (
          <TouchableOpacity
            key={control.id}
            style={styles.circleBtn}
            onPress={control.onPress}
            accessibilityLabel={control.accessibilityLabel}>
            <Ionicons name={control.icon} size={20} color={control.color} />
          </TouchableOpacity>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  topOverlayContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: DesignTokens.spacing.xl,
    paddingTop: DesignTokens.spacing.compact,
  },
  brandFloatingBadge: {
    backgroundColor: DesignTokens.colors.overlayCardLight,
    paddingHorizontal: DesignTokens.spacing.xl,
    paddingVertical: DesignTokens.spacing.md,
    borderRadius: DesignTokens.radii.xxl,
    borderWidth: 1,
    borderColor: DesignTokens.colors.overlayBorder,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  brandTitle: {
    ...DesignTokens.typography.sectionHeading,
    fontWeight: DesignTokens.typography.weights.extrabold,
    color: DesignTokens.colors.textPrimary,
    letterSpacing: -0.4,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.sm,
    backgroundColor: DesignTokens.colors.overlayCardLight,
    paddingHorizontal: DesignTokens.spacing.lg,
    paddingVertical: DesignTokens.spacing.md,
    borderRadius: DesignTokens.radii.xxl,
    borderWidth: 1,
    borderColor: DesignTokens.colors.overlayBorder,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  modePillLabel: {
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.medium,
    color: DesignTokens.colors.textSecondary,
  },
  modePillValue: {
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.accentCyan,
    textTransform: 'capitalize',
  },
  floatingControls: {
    position: 'absolute',
    right: DesignTokens.spacing.xl,
    top: 130,
    gap: DesignTokens.spacing.base,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.overlayCard,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
  },
});
