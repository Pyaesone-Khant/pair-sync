import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';

export interface PinpointSideControlsProps {
  bottomOffset: number;
  hasUserCoordinate: boolean;
  onCenterMarker: () => void;
  onSnapToGPS: () => void;
}

/**
 * Floating right-side map action buttons for Pinpoint mode.
 */
export const PinpointSideControls: React.FC<PinpointSideControlsProps> = ({
  bottomOffset,
  hasUserCoordinate,
  onCenterMarker,
  onSnapToGPS,
}) => {
  return (
    <View style={[styles.floatingSideControls, { bottom: bottomOffset }]}>
      <TouchableOpacity
        style={styles.sideFab}
        onPress={onCenterMarker}
        activeOpacity={0.7}
        accessibilityLabel="Center on Marker">
        <Ionicons name="locate" size={20} color={DesignTokens.colors.accentCyan} />
      </TouchableOpacity>

      {hasUserCoordinate ? (
        <TouchableOpacity
          style={styles.sideFab}
          onPress={onSnapToGPS}
          activeOpacity={0.7}
          accessibilityLabel="Snap to Current GPS">
          <Ionicons name="navigate" size={18} color={DesignTokens.colors.accentEmerald} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  floatingSideControls: {
    position: 'absolute',
    right: DesignTokens.spacing.xl,
    gap: DesignTokens.spacing.compact,
  },
  sideFab: {
    width: 44,
    height: 44,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.overlayFloating,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
});
