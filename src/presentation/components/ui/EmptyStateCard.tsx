import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';

export interface EmptyStateCardProps {
  /** Ionicons glyph rendered inside the top circular/rounded badge. */
  iconName: keyof typeof Ionicons.glyphMap;
  /** Accent color for the center icon (defaults to DesignTokens.colors.accentCyan). */
  iconColor?: string;
  /** Icon size in dp (defaults to 38). */
  iconSize?: number;
  /** Primary headline describing the empty/unpaired state. */
  title: string;
  /** Supporting explanatory copy rendered below the title. */
  subtitle: string;
  /** Optional CTA button(s) or footer composed directly via children. */
  children?: React.ReactNode;
  /** Optional container style override (e.g., bottom safe-area inset padding). */
  style?: StyleProp<ViewStyle>;
  /** Optional test identifier for automated assertions. */
  testID?: string;
}

/**
 * Composable centered empty-state primitive shared by screens with unpaired or empty views.
 * Uses children composition for primary CTAs to avoid boolean prop proliferation.
 */
export const EmptyStateCard: React.FC<EmptyStateCardProps> = ({
  iconName,
  iconColor = DesignTokens.colors.accentCyan,
  iconSize = 38,
  title,
  subtitle,
  children,
  style,
  testID,
}) => {
  return (
    <View style={[styles.container, style]} testID={testID}>
      <View style={styles.iconBadge}>
        <Ionicons name={iconName} size={iconSize} color={iconColor} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      {children ?? null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: DesignTokens.spacing.section,
    gap: DesignTokens.spacing.lg,
  },
  iconBadge: {
    width: 72,
    height: 72,
    borderRadius: DesignTokens.radii.modal,
    backgroundColor: DesignTokens.colors.bgCard,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: DesignTokens.spacing.xs,
  },
  title: {
    ...DesignTokens.typography.sectionHeading,
    fontSize: 19,
    color: DesignTokens.colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    ...DesignTokens.typography.label,
    fontWeight: DesignTokens.typography.weights.regular,
    color: DesignTokens.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
  },
});
