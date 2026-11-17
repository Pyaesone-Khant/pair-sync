import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { usePairingCeremony } from '@/presentation/features/pairing/PairingContext';

/**
 * Top navigation header for the Pairing Ceremony displaying the live Pair bond status badge.
 */
export function PairingHeader() {
  const { state } = usePairingCeremony();

  return (
    <View style={styles.header}>
      <View style={styles.headerTitleRow}>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Pairing Ceremony</Text>
        </View>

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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: DesignTokens.spacing.xxl,
    paddingTop: DesignTokens.spacing.xl,
    paddingBottom: DesignTokens.spacing.base,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleContainer: {
    flex: 1,
    marginRight: DesignTokens.spacing.base,
  },
  title: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.screenTitle,
  },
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
    backgroundColor: DesignTokens.colors.emeraldTintMedium,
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
