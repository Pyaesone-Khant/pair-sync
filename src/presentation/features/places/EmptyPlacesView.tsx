import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { EmptyStateCard } from '@/presentation/components/ui/EmptyStateCard';

/**
 * Props for {@link EmptyPlacesView}.
 */
export interface EmptyPlacesViewProps {
  onAddPlace: () => void;
}

/**
 * Empty state shown when no geofenced Safe Places have been configured yet.
 */
export function EmptyPlacesView({ onAddPlace }: EmptyPlacesViewProps) {
  return (
    <EmptyStateCard
      iconName="shield-checkmark-outline"
      title="No Safe Places Configured"
      subtitle="Create geofenced zones (like Home or Office) to receive private automated arrival and departure alerts."
      style={styles.emptyContainer}>
      <TouchableOpacity
        testID="places-empty-add-cta"
        style={styles.emptyAddBtn}
        onPress={onAddPlace}
        activeOpacity={0.85}>
        <Ionicons name="pin" size={17} color={DesignTokens.colors.bgPrimary} />
        <Text style={styles.emptyAddBtnText}>Add Safe Place</Text>
      </TouchableOpacity>
    </EmptyStateCard>
  );
}

const styles = StyleSheet.create({
  emptyContainer: {
    paddingVertical: 70,
    paddingHorizontal: 28,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.accentCyan,
    paddingVertical: DesignTokens.spacing.base,
    paddingHorizontal: DesignTokens.spacing.xxl,
    borderRadius: DesignTokens.radii.base,
    marginTop: DesignTokens.spacing.md,
  },
  emptyAddBtnText: {
    color: DesignTokens.colors.bgPrimary,
    ...DesignTokens.typography.button,
  },
});
