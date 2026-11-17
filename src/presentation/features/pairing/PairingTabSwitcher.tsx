import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { PairingTab, usePairingCeremony } from '@/presentation/features/pairing/PairingContext';

const PAIRING_TABS: Array<{
  id: PairingTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { id: 'myCode', label: 'My QR Code', icon: 'qr-code-outline' },
  { id: 'scanner', label: 'Scan Partner', icon: 'scan-outline' },
];

/**
 * Segmented control switching cleanly between local QR presentation and partner scanning variants.
 */
export function PairingTabSwitcher() {
  const { state, actions } = usePairingCeremony();

  return (
    <View style={styles.tabSwitcher}>
      {PAIRING_TABS.map((tab) => {
        const isActive = state.activeTab === tab.id;
        return (
          <TouchableOpacity
            key={tab.id}
            testID={`pair-tab-${tab.id}`}
            style={[styles.switchBtn, isActive && styles.switchBtnActive]}
            onPress={() => actions.setActiveTab(tab.id)}>
            <Ionicons
              name={tab.icon}
              size={15}
              color={isActive ? DesignTokens.colors.accentCyan : DesignTokens.colors.textSecondary}
            />
            <Text style={[styles.switchBtnText, isActive && styles.switchBtnTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabSwitcher: {
    flexDirection: 'row',
    backgroundColor: DesignTokens.colors.bgCard,
    marginHorizontal: DesignTokens.spacing.xl,
    marginTop: DesignTokens.spacing.sm,
    marginBottom: DesignTokens.spacing.lg,
    borderRadius: DesignTokens.radii.base,
    padding: DesignTokens.spacing.xs,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
  },
  switchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.sm,
    paddingVertical: 9,
    borderRadius: DesignTokens.radii.sm,
  },
  switchBtnActive: {
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
  },
  switchBtnText: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.caption,
  },
  switchBtnTextActive: {
    color: DesignTokens.colors.accentCyan,
    fontWeight: DesignTokens.typography.weights.semibold,
  },
});
