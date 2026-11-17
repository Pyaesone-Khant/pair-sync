import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { DesignTokens } from '@/constants/theme';
import { useLocationStore } from '@/presentation/stores/location-store';
import { calculateProximityRadar } from '@/presentation/utils/radar';

export interface PartnerStatusCardProps {
  partnerName: string;
  partnerAvatarUrl?: string | null;
  partnerInitials?: string;
  onInitiateCall: () => void;
  onOpenChat: () => void;
}

/**
 * Clean presentation card rendering ambient presence, battery telemetry,
 * motion activity, proximity radar, and direct P2P call action.
 * Adheres to Clean Architecture and frontend-design principles.
 */
export const PartnerStatusCard: React.FC<PartnerStatusCardProps> = ({
  partnerName,
  partnerAvatarUrl,
  partnerInitials,
  onInitiateCall,
  onOpenChat,
}) => {
  const myTelemetry = useLocationStore((state) => state.myTelemetry);
  const peerTelemetry = useLocationStore((state) => state.peerTelemetry);
  const isPeerViewingMe = useLocationStore((state) => state.isPeerViewingMe);

  const radar = calculateProximityRadar(
    myTelemetry.coordinate,
    peerTelemetry.coordinate
  );

  const isLowBattery =
    peerTelemetry.batteryPercent !== null && peerTelemetry.batteryPercent <= 15;

  return (
    <View style={styles.cardContainer}>
      <View style={styles.headerRow}>
        <View style={styles.avatarCircle}>
          {partnerAvatarUrl ? (
            <Image
              source={{ uri: partnerAvatarUrl }}
              style={styles.avatarImage}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <Text style={styles.avatarText}>
              {partnerInitials || partnerName.charAt(0).toUpperCase()}
            </Text>
          )}
        </View>

        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <Text style={styles.partnerName}>{partnerName}</Text>
            {isPeerViewingMe && (
              <View style={styles.liveBadge}>
                <Ionicons name="eye" size={11} color={DesignTokens.colors.accentDanger} />
                <Text style={styles.liveBadgeText}>Live</Text>
              </View>
            )}
          </View>
          <Text style={styles.distanceText}>{radar.formattedDistance}</Text>
        </View>

        {peerTelemetry.batteryPercent !== null && (
          <View
            style={[
              styles.batteryPill,
              isLowBattery && styles.batteryPillWarning,
            ]}>
            <Ionicons
              name={
                peerTelemetry.isCharging
                  ? 'flash'
                  : isLowBattery
                  ? 'battery-dead'
                  : 'battery-half'
              }
              size={13}
              color={
                peerTelemetry.isCharging
                  ? DesignTokens.colors.accentEmerald
                  : isLowBattery
                  ? DesignTokens.colors.accentDanger
                  : DesignTokens.colors.textPrimary
              }
            />
            <Text style={styles.batteryText}>{peerTelemetry.batteryPercent}%</Text>
          </View>
        )}
      </View>

      <View style={styles.telemetryRow}>
        <View style={styles.statusPill}>
          <Ionicons
            name={
              peerTelemetry.motionActivity === 'Driving'
                ? 'car-outline'
                : peerTelemetry.motionActivity === 'Walking'
                ? 'walk-outline'
                : 'home-outline'
            }
            size={13}
            color={DesignTokens.colors.accentCyan}
          />
          <Text style={styles.statusPillText}>
            {peerTelemetry.motionActivity === 'Driving'
              ? 'Driving'
              : peerTelemetry.motionActivity === 'Walking'
              ? 'Walking'
              : 'Stationary'}
          </Text>
        </View>

        {radar.drivingEtaMinutes !== null && (
          <Text style={styles.etaText}>
            ~{radar.drivingEtaMinutes} min drive • ~{radar.walkingEtaMinutes} min walk
          </Text>
        )}
      </View>

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.actionButton, styles.chatButton]}
          onPress={onOpenChat}>
          <Ionicons name="chatbubble-ellipses-outline" size={17} color={DesignTokens.colors.white} />
          <Text style={styles.chatButtonText}>Message</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.callButton]}
          onPress={onInitiateCall}>
          <Ionicons name="call" size={17} color={DesignTokens.colors.white} />
          <Text style={styles.callButtonText}>Call</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.xl,
    padding: DesignTokens.spacing.xl,
    marginHorizontal: DesignTokens.spacing.xl,
    marginVertical: DesignTokens.spacing.xs,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: DesignTokens.spacing.base,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentRose,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: DesignTokens.spacing.base,
    borderWidth: 1.5,
    borderColor: DesignTokens.colors.white,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    ...DesignTokens.typography.modalTitle,
    color: DesignTokens.colors.white,
  },
  infoCol: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
  },
  partnerName: {
    ...DesignTokens.typography.sectionHeading,
    fontWeight: DesignTokens.typography.weights.semibold,
    color: DesignTokens.colors.textPrimary,
  },
  liveBadge: {
    backgroundColor: DesignTokens.colors.dangerTint,
    paddingHorizontal: DesignTokens.spacing.md,
    paddingVertical: DesignTokens.spacing.xxs,
    borderRadius: DesignTokens.radii.md,
    borderWidth: 1,
    borderColor: DesignTokens.colors.accentRose,
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
  },
  liveBadgeText: {
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.accentRose,
  },
  distanceText: {
    ...DesignTokens.typography.caption,
    fontWeight: DesignTokens.typography.weights.regular,
    color: DesignTokens.colors.textSecondary,
    marginTop: DesignTokens.spacing.xxs,
  },
  batteryPill: {
    backgroundColor: DesignTokens.colors.bgElevated,
    paddingHorizontal: DesignTokens.spacing.compact,
    paddingVertical: 5,
    borderRadius: DesignTokens.radii.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
  },
  batteryPillWarning: {
    backgroundColor: DesignTokens.colors.dangerTint,
    borderWidth: 1,
    borderColor: DesignTokens.colors.accentRose,
  },
  batteryText: {
    ...DesignTokens.typography.metaBold,
    color: DesignTokens.colors.textPrimary,
  },
  telemetryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.compact,
    marginBottom: DesignTokens.spacing.lg,
  },
  statusPill: {
    backgroundColor: DesignTokens.colors.bgElevated,
    paddingHorizontal: DesignTokens.spacing.compact,
    paddingVertical: 5,
    borderRadius: DesignTokens.radii.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
  },
  statusPillText: {
    ...DesignTokens.typography.meta,
    color: DesignTokens.colors.textPrimary,
  },
  etaText: {
    ...DesignTokens.typography.screenSubtitle,
    color: DesignTokens.colors.textSecondary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: DesignTokens.spacing.compact,
  },
  actionButton: {
    flex: 1,
    paddingVertical: DesignTokens.spacing.base,
    borderRadius: DesignTokens.radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: DesignTokens.spacing.md,
  },
  chatButton: {
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
  },
  chatButtonText: {
    ...DesignTokens.typography.bodyBold,
    color: DesignTokens.colors.textPrimary,
  },
  callButton: {
    backgroundColor: DesignTokens.colors.accentEmerald,
  },
  callButtonText: {
    ...DesignTokens.typography.bodyBold,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.bgPrimary,
  },
});
