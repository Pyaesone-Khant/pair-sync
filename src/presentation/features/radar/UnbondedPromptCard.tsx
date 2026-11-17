import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';

/**
 * Props for {@link UnbondedPromptCard}.
 */
export interface UnbondedPromptCardProps {
  onPressPair: () => void;
}

/**
 * Onboarding prompt displayed over the Radar viewport when the device has no active Partner pair.
 */
export function UnbondedPromptCard({ onPressPair }: UnbondedPromptCardProps) {
  return (
    <View style={styles.unbondedCard}>
      <View style={styles.unbondedHeaderRow}>
        <View style={styles.unbondedIconBadge}>
          <Ionicons name="link-outline" size={22} color={DesignTokens.colors.accentCyan} />
        </View>
        <View style={styles.unbondedTextCol}>
          <Text style={styles.unbondedTitle}>No Paired Partner</Text>
          <Text style={styles.unbondedSubtitle}>
            Pair with your partner to share real-time location, safe places alerts, and encrypted
            chat.
          </Text>
        </View>
      </View>
      <TouchableOpacity
        testID="unbonded-pair-cta"
        style={styles.pairNowBtn}
        onPress={onPressPair}
        activeOpacity={0.85}>
        <Ionicons name="qr-code-outline" size={16} color={DesignTokens.colors.bgPrimary} />
        <Text style={styles.pairNowBtnText}>Start Pairing Ceremony</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  unbondedCard: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.xl,
    padding: DesignTokens.spacing.card,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    gap: DesignTokens.spacing.lg,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  unbondedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.base,
  },
  unbondedIconBadge: {
    width: 46,
    height: 46,
    borderRadius: DesignTokens.radii.lg,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unbondedTextCol: {
    flex: 1,
  },
  unbondedTitle: {
    ...DesignTokens.typography.bodyLg,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.textPrimary,
    letterSpacing: -0.3,
  },
  unbondedSubtitle: {
    ...DesignTokens.typography.screenSubtitle,
    color: DesignTokens.colors.textSecondary,
    lineHeight: 17,
    marginTop: DesignTokens.spacing.xxs,
  },
  pairNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.accentCyan,
    paddingVertical: DesignTokens.spacing.base,
    borderRadius: DesignTokens.radii.base,
  },
  pairNowBtnText: {
    ...DesignTokens.typography.button,
    color: DesignTokens.colors.bgPrimary,
  },
});
