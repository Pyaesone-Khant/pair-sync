import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Marker, LatLng, MapMarkerProps, AnimatedRegion } from 'react-native-maps';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { DesignTokens } from '@/constants/theme';
import { GeographicCoordinate } from '@/domain/places/place';
import { useInterpolatedCoordinate } from '@/presentation/hooks/useInterpolatedCoordinate';

export interface PartnerMarkerProps {
  coordinate: GeographicCoordinate;
  partnerDisplayName: string;
  partnerAvatarUrl?: string | null;
  partnerInitials: string;
  batteryPercent: number | null;
  motionActivity: string;
}

const AnimatedMarker = Marker.Animated as unknown as React.ComponentType<
  Omit<MapMarkerProps, 'coordinate'> & {
    coordinate: LatLng | AnimatedRegion;
    children?: React.ReactNode;
  }
>;

/**
 * Pure, memoized partner location marker.
 * Uses Marker.Animated with a native AnimatedRegion to animate position smoothly
 * across the map surface at 60 FPS without triggering React re-renders.
 */
export const PartnerMarker = React.memo(
  function PartnerMarker({
    coordinate,
    partnerDisplayName,
    partnerAvatarUrl,
    partnerInitials,
    batteryPercent,
    motionActivity,
  }: PartnerMarkerProps) {
    const animatedCoordinate = useInterpolatedCoordinate(coordinate, 1200);

    if (!animatedCoordinate) return null;

    return (
      <AnimatedMarker
        coordinate={animatedCoordinate}
        title={partnerDisplayName}
        anchor={{ x: 0.5, y: 0.8 }}
      >
        <View style={styles.peerMarkerContainer}>
          <View style={styles.peerCalloutBubble}>
            <Ionicons
              name={
                (batteryPercent ?? 0) <= 20
                  ? 'battery-dead'
                  : (batteryPercent ?? 0) <= 50
                  ? 'battery-half'
                  : 'battery-full'
              }
              size={12}
              color={
                batteryPercent !== null && batteryPercent <= 20
                  ? DesignTokens.colors.accentDanger
                  : DesignTokens.colors.accentEmerald
              }
            />
            <Text style={styles.peerCalloutText}>
              {batteryPercent !== null ? `${batteryPercent}%` : '--%'}
            </Text>
            <Text style={styles.peerCalloutDivider}>•</Text>
            <Ionicons
              name={
                motionActivity === 'Driving'
                  ? 'car-outline'
                  : motionActivity === 'Walking'
                  ? 'walk-outline'
                  : 'home-outline'
              }
              size={12}
              color={DesignTokens.colors.textPrimary}
            />
            <Text style={styles.peerCalloutText}>
              {motionActivity || 'Stationary'}
            </Text>
          </View>
          <View style={styles.peerAvatarCircle}>
            {partnerAvatarUrl ? (
              <Image
                source={{ uri: partnerAvatarUrl }}
                style={styles.peerAvatarImage}
                contentFit="cover"
              />
            ) : (
              <Text style={styles.peerAvatarText}>{partnerInitials}</Text>
            )}
          </View>
          <View style={styles.peerPinTip} />
        </View>
      </AnimatedMarker>
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.coordinate.latitude === nextProps.coordinate.latitude &&
      prevProps.coordinate.longitude === nextProps.coordinate.longitude &&
      prevProps.partnerDisplayName === nextProps.partnerDisplayName &&
      prevProps.partnerAvatarUrl === nextProps.partnerAvatarUrl &&
      prevProps.partnerInitials === nextProps.partnerInitials &&
      prevProps.batteryPercent === nextProps.batteryPercent &&
      prevProps.motionActivity === nextProps.motionActivity
    );
  }
);

const styles = StyleSheet.create({
  peerMarkerContainer: {
    alignItems: 'center',
  },
  peerCalloutBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    backgroundColor: DesignTokens.colors.bgCard,
    paddingHorizontal: DesignTokens.spacing.md,
    paddingVertical: DesignTokens.spacing.xs,
    borderRadius: DesignTokens.radii.md,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    marginBottom: DesignTokens.spacing.xs,
  },
  peerCalloutText: {
    ...DesignTokens.typography.micro,
    color: DesignTokens.colors.textPrimary,
  },
  peerCalloutDivider: {
    ...DesignTokens.typography.micro,
    fontWeight: DesignTokens.typography.weights.regular,
    color: DesignTokens.colors.textMuted,
  },
  peerAvatarCircle: {
    width: 28,
    height: 28,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentEmerald,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: DesignTokens.colors.white,
    overflow: 'hidden',
  },
  peerAvatarImage: {
    width: '100%',
    height: '100%',
  },
  peerAvatarText: {
    ...DesignTokens.typography.meta,
    fontWeight: DesignTokens.typography.weights.extrabold,
    color: DesignTokens.colors.white,
  },
  peerPinTip: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderBottomWidth: 0,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: DesignTokens.colors.accentEmerald,
  },
});
