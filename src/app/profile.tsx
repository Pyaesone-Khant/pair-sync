import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { ScreenHeader } from '@/presentation/components/ui/ScreenHeader';
import {
  MetricInfoCard,
  MetricInfoDivider,
  MetricInfoRow,
} from '@/presentation/features/profile/MetricInfoCard';
import { ProfileHeroCard } from '@/presentation/features/profile/ProfileHeroCard';
import { useProfileIdentity } from '@/presentation/features/profile/useProfileIdentity';

/**
 * Dedicated Profile & Identity Screen.
 * Composes ScreenHeader, ProfileHeroCard, and MetricInfoCard backed by useProfileIdentity.
 */
export default function ProfileScreen() {
  const { state, actions, meta } = useProfileIdentity();

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <View style={styles.container}>
        <ScreenHeader title="Profile" style={styles.headerBorder}>
          <View style={styles.verifiedChip}>
            <Ionicons
              name="checkmark-circle"
              size={13}
              color={DesignTokens.colors.accentEmerald}
            />
            <Text style={styles.verifiedChipText}>Verified</Text>
          </View>
        </ScreenHeader>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <ProfileHeroCard
            initials={state.initials}
            displayName={state.displayName}
            email={state.email}
          />

          <MetricInfoCard
            iconName="hardware-chip-outline"
            iconColor={DesignTokens.colors.accentCyan}
            title="Device Pairing">
            <MetricInfoRow label="Total Paired Devices">
              <View style={styles.metricBadge}>
                <Text style={styles.metricBadgeText}>
                  {state.pairCount} Active Pair{state.pairCount === 1 ? '' : 's'}
                </Text>
              </View>
            </MetricInfoRow>
            <MetricInfoDivider />
            <MetricInfoRow label="Device ID" value={state.deviceId} />
          </MetricInfoCard>

          <MetricInfoCard
            iconName="cloud-outline"
            iconColor={DesignTokens.colors.accentEmerald}
            title="Connection & Privacy">
            <MetricInfoRow label="Status">
              <View style={styles.statusIndicatorRow}>
                <View style={styles.greenPulseDot} />
                <Text style={styles.metricValueHighlight}>Connected</Text>
              </View>
            </MetricInfoRow>
            <MetricInfoDivider />
            <MetricInfoRow label="Storage" value="Encrypted Local SQLite" />
          </MetricInfoCard>

          <MetricInfoCard
            iconName="information-circle-outline"
            iconColor={DesignTokens.colors.textSecondary}
            title="About">
            <MetricInfoRow label="App Version" value="PairSync 1.0.0" />
          </MetricInfoCard>

          {state.hasAccount ? (
            <TouchableOpacity
              style={styles.signOutBtn}
              onPress={actions.confirmSignOut}
              disabled={meta.isLoading}
              activeOpacity={0.8}
              accessibilityLabel="Log Out">
              {meta.isLoading ? (
                <ActivityIndicator size="small" color={DesignTokens.colors.accentDanger} />
              ) : (
                <>
                  <Ionicons
                    name="log-out-outline"
                    size={18}
                    color={DesignTokens.colors.accentDanger}
                  />
                  <Text style={styles.signOutBtnText}>Log Out</Text>
                </>
              )}
            </TouchableOpacity>
          ) : null}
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
  headerBorder: {
    paddingBottom: DesignTokens.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: DesignTokens.colors.bgElevated,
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
    paddingBottom: 120,
    gap: DesignTokens.spacing.xl,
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
  metricValueHighlight: {
    ...DesignTokens.typography.captionBold,
    color: DesignTokens.colors.accentEmerald,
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
