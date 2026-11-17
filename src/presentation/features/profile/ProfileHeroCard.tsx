import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';

export interface ProfileHeroCardProps {
  /** User initials rendered inside the hero avatar ring. */
  initials: string;
  /** Authenticated Google display name or fallback label. */
  displayName: string;
  /** Authenticated email address. */
  email: string;
}

/**
 * Hero identity summary card displaying initials avatar, Google account pill, and email.
 */
export const ProfileHeroCard: React.FC<ProfileHeroCardProps> = ({
  initials,
  displayName,
  email,
}) => {
  return (
    <View style={styles.profileHeroCard}>
      <View style={styles.avatarCircle}>
        <Text style={styles.avatarInitials}>{initials}</Text>
      </View>

      <View style={styles.heroInfoCol}>
        <View style={styles.heroNameRow}>
          <Text style={styles.heroName} numberOfLines={1}>
            {displayName}
          </Text>
          <View style={styles.googlePill}>
            <Ionicons name="logo-google" size={11} color={DesignTokens.colors.brandGoogle} />
            <Text style={styles.googlePillText}>Google</Text>
          </View>
        </View>

        <Text style={styles.heroEmail} numberOfLines={1}>
          {email}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  profileHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.xxl,
    padding: DesignTokens.spacing.card,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    gap: DesignTokens.spacing.xl,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 2,
    borderColor: DesignTokens.colors.accentCyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    ...DesignTokens.typography.screenTitle,
    letterSpacing: 0,
    color: DesignTokens.colors.accentCyan,
  },
  heroInfoCol: {
    flex: 1,
  },
  heroNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
    marginBottom: DesignTokens.spacing.xs,
  },
  heroName: {
    ...DesignTokens.typography.cardTitle,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.textPrimary,
  },
  googlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: DesignTokens.colors.dangerTint,
    paddingVertical: DesignTokens.spacing.xxs,
    paddingHorizontal: DesignTokens.spacing.sm,
    borderRadius: DesignTokens.radii.xs,
  },
  googlePillText: {
    ...DesignTokens.typography.micro,
    color: DesignTokens.colors.brandGoogle,
  },
  heroEmail: {
    ...DesignTokens.typography.caption,
    fontWeight: DesignTokens.typography.weights.regular,
    color: DesignTokens.colors.textSecondary,
    marginBottom: DesignTokens.spacing.sm,
  },
});
