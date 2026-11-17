import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { ScreenHeader } from '@/presentation/components/ui/ScreenHeader';
import { usePairingCeremony } from '@/presentation/features/pairing/PairingContext';

/**
 * Top navigation header for the Pairing Ceremony displaying the live Pair bond status badge.
 */
export function PairingHeader() {
  const { state } = usePairingCeremony();

  return (
    <ScreenHeader title="Pairing Ceremony">
      <View
        style={[
          styles.bondBadge,
          state.isPaired ? styles.bondBadgeActive : styles.bondBadgeInactive,
        ]}>
        <Ionicons
          name={state.isPaired ? 'checkmark-circle' : 'radio-outline'}
          size={11}
          color={
            state.isPaired
              ? DesignTokens.colors.accentEmerald
              : DesignTokens.colors.accentCyan
          }
        />
        <Text
          style={[
            styles.bondBadgeText,
            state.isPaired ? styles.bondBadgeTextActive : styles.bondBadgeTextInactive,
          ]}>
          {state.isPaired ? 'Bond Active' : 'Awaiting Pair'}
        </Text>
      </View>
    </ScreenHeader>
  );
}

const styles = StyleSheet.create({
  bondBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    paddingHorizontal: DesignTokens.spacing.compact,
    paddingVertical: 5,
    borderRadius: DesignTokens.radii.md,
    borderWidth: 1,
  },
  bondBadgeActive: {
    backgroundColor: DesignTokens.colors.emeraldTint,
    borderColor: DesignTokens.colors.accentEmerald,
  },
  bondBadgeInactive: {
    backgroundColor: DesignTokens.colors.cyanTint,
    borderColor: DesignTokens.colors.accentCyan,
  },
  bondBadgeText: {
    ...DesignTokens.typography.badge,
  },
  bondBadgeTextActive: {
    color: DesignTokens.colors.accentEmerald,
  },
  bondBadgeTextInactive: {
    color: DesignTokens.colors.accentCyan,
  },
});
