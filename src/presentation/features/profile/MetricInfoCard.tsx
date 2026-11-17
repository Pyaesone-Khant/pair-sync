import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';

export interface MetricInfoCardProps {
  /** Ionicons glyph name for the section header badge. */
  iconName: keyof typeof Ionicons.glyphMap;
  /** Color applied to the section header icon. */
  iconColor: string;
  /** Section card title. */
  title: string;
  /** Metric rows and dividers composed inside the card. */
  children: React.ReactNode;
}

export interface MetricInfoRowProps {
  /** Left-hand metric label. */
  label: string;
  /** Right-hand plain text value when no custom child badge is passed. */
  value?: string;
  /** Custom right-hand content (badges, status indicators, etc.) composed via children. */
  children?: React.ReactNode;
}

/**
 * Section card container with a consistent icon badge header for Profile telemetry rows.
 */
export const MetricInfoCard: React.FC<MetricInfoCardProps> = ({
  iconName,
  iconColor,
  title,
  children,
}) => {
  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionHeaderIcon}>
          <Ionicons name={iconName} size={15} color={iconColor} />
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
};

/**
 * Key-value row inside MetricInfoCard, supporting either plain text `value` or custom `children`.
 */
export const MetricInfoRow: React.FC<MetricInfoRowProps> = ({ label, value, children }) => {
  return (
    <View style={styles.metricRow}>
      <Text style={styles.metricLabel}>{label}</Text>
      {children ? (
        children
      ) : (
        <Text style={styles.metricValue} numberOfLines={1}>
          {value ?? ''}
        </Text>
      )}
    </View>
  );
};

/**
 * Subtle horizontal divider separating rows inside MetricInfoCard.
 */
export const MetricInfoDivider: React.FC = () => <View style={styles.divider} />;

const styles = StyleSheet.create({
  sectionCard: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.xl,
    padding: DesignTokens.spacing.xl,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
    marginBottom: DesignTokens.spacing.lg,
  },
  sectionHeaderIcon: {
    width: 26,
    height: 26,
    borderRadius: DesignTokens.radii.sm,
    backgroundColor: DesignTokens.colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    ...DesignTokens.typography.captionBold,
    color: DesignTokens.colors.textLabel,
    letterSpacing: 0.1,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: DesignTokens.spacing.xs,
  },
  metricLabel: {
    ...DesignTokens.typography.caption,
    fontWeight: DesignTokens.typography.weights.regular,
    color: DesignTokens.colors.textSecondary,
  },
  metricValue: {
    ...DesignTokens.typography.caption,
    color: DesignTokens.colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: DesignTokens.colors.hairlineSubtle,
    marginVertical: DesignTokens.spacing.compact,
  },
});
