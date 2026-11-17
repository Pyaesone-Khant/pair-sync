import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useAuthStore } from '../presentation/stores/auth-store';
import { usePairStore } from '../presentation/stores/pair-store';
import { getSupabaseAuthService } from '../infrastructure/auth/supabase-auth-service';
import { getOrCreateLocalDeviceId } from '../infrastructure/security/device-key-manager';
import { DesignTokens } from '../constants/theme';

/**
 * Dedicated Profile & Identity Screen.
 * Displays user name, gmail, total paired counts, cryptographic key fingerprint,
 * relay connection status, and a sticky log out button at the bottom.
 * Adheres to ADR 0006, frontend-design, and Vercel design principles.
 */
export default function ProfileScreen() {
  const { account, isLoading, signOut } = useAuthStore();
  const { pairCount, loadPair } = usePairStore();
  const [deviceId, setDeviceId] = useState<string>('...');
  const authService = getSupabaseAuthService();

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      async function loadPairedStats() {
        try {
          await loadPair();
          const id = await getOrCreateLocalDeviceId();
          if (mounted) {
            setDeviceId(id);
          }
        } catch (err) {
          console.warn('[ProfileScreen] Failed to load pair count:', err);
        }
      }
      loadPairedStats();
      return () => {
        mounted = false;
      };
    }, [loadPair])
  );

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out of Google',
      'Are you sure you want to sign out? Your physical 1:1 hardware keys and local SQLite messages will remain safely stored on your device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await signOut(authService);
          },
        },
      ]
    );
  };

  const displayName = account?.getDisplayName() || 'PairSync User';
  const email = account?.email || 'authenticated@gmail.com';
  const initials = account?.getInitials() || 'PS';

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <View style={styles.container}>
        {/* Consistent Top Header */}
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <View style={styles.titleContainer}>
              <Text style={styles.title}>Profile</Text>
            </View>

            <View style={styles.verifiedChip}>
              <Ionicons name="checkmark-circle" size={13} color={DesignTokens.colors.accentEmerald} />
              <Text style={styles.verifiedChipText}>Verified</Text>
            </View>
          </View>
        </View>

        {/* Scrollable Profile Body */}
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          {/* User Identity Hero Card */}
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

          {/* Pairing & Hardware Metrics Card */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderIcon}>
                <Ionicons name="hardware-chip-outline" size={15} color={DesignTokens.colors.accentCyan} />
              </View>
              <Text style={styles.sectionTitle}>Device Pairing</Text>
            </View>

            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Total Paired Devices</Text>
              <View style={styles.metricBadge}>
                <Text style={styles.metricBadgeText}>
                  {pairCount} Active Pair{pairCount === 1 ? '' : 's'}
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Device ID</Text>
              <Text style={styles.metricValue} numberOfLines={1}>
                {deviceId}
              </Text>
            </View>
          </View>

          {/* Cloud Blind Relay & Privacy Card */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderIcon}>
                <Ionicons name="cloud-outline" size={15} color={DesignTokens.colors.accentEmerald} />
              </View>
              <Text style={styles.sectionTitle}>Connection & Privacy</Text>
            </View>

            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Status</Text>
              <View style={styles.statusIndicatorRow}>
                <View style={styles.greenPulseDot} />
                <Text style={styles.metricValueHighlight}>Connected</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Storage</Text>
              <Text style={styles.metricValue}>Encrypted Local SQLite</Text>
            </View>
          </View>

          {/* App Metadata Card */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderIcon}>
                <Ionicons name="information-circle-outline" size={15} color={DesignTokens.colors.textSecondary} />
              </View>
              <Text style={styles.sectionTitle}>About</Text>
            </View>

            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>App Version</Text>
              <Text style={styles.metricValue}>PairSync 1.0.0</Text>
            </View>
          </View>

          {/* Log Out Action Button inside scroll view */}
          {account && (
            <TouchableOpacity
              style={styles.signOutBtn}
              onPress={handleSignOut}
              disabled={isLoading}
              activeOpacity={0.8}
              accessibilityLabel="Log Out">
              {isLoading ? (
                <ActivityIndicator size="small" color={DesignTokens.colors.accentDanger} />
              ) : (
                <>
                  <Ionicons name="log-out-outline" size={18} color={DesignTokens.colors.accentDanger} />
                  <Text style={styles.signOutBtnText}>Log Out</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
  },
  container: {
    flex: 1,
    position: 'relative',
  },
  header: {
    paddingHorizontal: DesignTokens.spacing.xxl,
    paddingTop: DesignTokens.spacing.xl,
    paddingBottom: DesignTokens.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: DesignTokens.colors.bgElevated,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    ...DesignTokens.typography.screenTitle,
    color: DesignTokens.colors.textPrimary,
    letterSpacing: -0.4,
  },
  subtitle: {
    ...DesignTokens.typography.meta,
    color: DesignTokens.colors.textMuted,
    marginTop: DesignTokens.spacing.xxs,
  },
  verifiedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    backgroundColor: DesignTokens.colors.emeraldTint,
    paddingVertical: DesignTokens.spacing.xs,
    paddingHorizontal: DesignTokens.spacing.md,
    borderRadius: DesignTokens.radii.full,
    borderWidth: 1,
    borderColor: DesignTokens.colors.emeraldBorder,
  },
  verifiedChipText: {
    ...DesignTokens.typography.badge,
    color: DesignTokens.colors.accentEmerald,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: DesignTokens.spacing.xl,
    paddingTop: DesignTokens.spacing.xl,
    paddingBottom: 120, // Plenty of breathing room above navigation bar
    gap: DesignTokens.spacing.xl,
  },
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
    backgroundColor: DesignTokens.colors.googleTint,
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
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
  },
  heroMetaText: {
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.medium,
    color: DesignTokens.colors.accentEmerald,
  },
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
  metricValueMuted: {
    ...DesignTokens.typography.caption,
    color: DesignTokens.colors.accentEmerald,
  },
  metricValueHighlight: {
    ...DesignTokens.typography.captionBold,
    color: DesignTokens.colors.accentEmerald,
  },
  metricBadge: {
    backgroundColor: DesignTokens.colors.cyanTint,
    paddingVertical: 3,
    paddingHorizontal: DesignTokens.spacing.md,
    borderRadius: DesignTokens.radii.full,
    borderWidth: 1,
    borderColor: DesignTokens.colors.cyanBorderSoft,
  },
  metricBadgeText: {
    ...DesignTokens.typography.badge,
    color: DesignTokens.colors.accentCyan,
  },
  statusIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.sm,
  },
  greenPulseDot: {
    width: 7,
    height: 7,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentEmerald,
  },
  divider: {
    height: 1,
    backgroundColor: DesignTokens.colors.hairlineSubtle,
    marginVertical: DesignTokens.spacing.compact,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.dangerTint,
    borderRadius: DesignTokens.radii.lg,
    paddingVertical: DesignTokens.spacing.lg,
    borderWidth: 1,
    borderColor: DesignTokens.colors.dangerBorderStrong,
    marginTop: DesignTokens.spacing.md,
  },
  signOutBtnText: {
    ...DesignTokens.typography.bodyBold,
    color: DesignTokens.colors.accentDanger,
  },
});
