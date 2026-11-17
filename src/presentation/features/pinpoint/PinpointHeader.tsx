import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { GeographicCoordinate } from '@/domain/places/place';

export interface PinpointHeaderProps {
  topOffset: number;
  title: string;
  coordinate: GeographicCoordinate;
  onBack: () => void;
  onDone: () => void;
}

/**
 * Floating top navigation bar for Pinpoint Location selection.
 */
export const PinpointHeader: React.FC<PinpointHeaderProps> = ({
  topOffset,
  title,
  coordinate,
  onBack,
  onDone,
}) => {
  return (
    <View style={[styles.topHeader, { top: topOffset }]}>
      <TouchableOpacity
        style={styles.iconCircleBtn}
        onPress={onBack}
        activeOpacity={0.7}
        accessibilityLabel="Back and Cancel">
        <Ionicons name="chevron-back" size={22} color={DesignTokens.colors.textPrimary} />
      </TouchableOpacity>

      <View style={styles.headerTitleContainer}>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.headerSubtitle}>
          {coordinate.latitude.toFixed(4)}°, {coordinate.longitude.toFixed(4)}°
        </Text>
      </View>

      <TouchableOpacity
        style={styles.doneBtn}
        onPress={onDone}
        activeOpacity={0.8}
        accessibilityLabel="Done">
        <Ionicons name="checkmark" size={16} color={DesignTokens.colors.bgPrimary} />
        <Text style={styles.doneBtnText}>Done</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  topHeader: {
    position: 'absolute',
    left: DesignTokens.spacing.xl,
    right: DesignTokens.spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: DesignTokens.colors.overlayFloating,
    paddingHorizontal: DesignTokens.spacing.base,
    paddingVertical: DesignTokens.spacing.compact,
    borderRadius: DesignTokens.radii.pill,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: DesignTokens.spacing.compact,
  },
  headerTitle: {
    ...DesignTokens.typography.bodyBold,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.textPrimary,
  },
  headerSubtitle: {
    ...DesignTokens.typography.meta,
    color: DesignTokens.colors.accentCyan,
    marginTop: DesignTokens.spacing.xxs,
  },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    backgroundColor: DesignTokens.colors.accentCyan,
    paddingHorizontal: DesignTokens.spacing.lg,
    paddingVertical: DesignTokens.spacing.md,
    borderRadius: DesignTokens.radii.xl,
    shadowColor: DesignTokens.colors.accentCyan,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  doneBtnText: {
    ...DesignTokens.typography.button,
    color: DesignTokens.colors.bgPrimary,
  },
});
