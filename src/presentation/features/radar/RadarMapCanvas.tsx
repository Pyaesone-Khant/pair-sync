import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MapView, { Circle, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { BoundaryEventBanner } from '@/presentation/components/BoundaryEventBanner';
import { PartnerMarker } from '@/presentation/components/PartnerMarker';
import { UserMarker } from '@/presentation/components/UserMarker';
import { useRadarView } from '@/presentation/features/radar/RadarContext';

/**
 * Renders the full-viewport interactive Radar map canvas, Safe Place geofence rings,
 * local & remote animated peer markers, and autonomous boundary event toast overlay.
 */
export function RadarMapCanvas() {
  const { state, actions, meta } = useRadarView();

  return (
    <>
      <MapView
        ref={meta.mapRef}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        style={styles.map}
        userInterfaceStyle="dark"
        loadingEnabled={true}
        loadingIndicatorColor={DesignTokens.colors.accentCyan}
        loadingBackgroundColor={DesignTokens.colors.bgPrimary}
        showsUserLocation={true}
        showsMyLocationButton={false}
        showsCompass={true}
        initialRegion={{
          latitude: state.initialCenter.latitude,
          longitude: state.initialCenter.longitude,
          latitudeDelta: 0.015,
          longitudeDelta: 0.015,
        }}>
        {state.places.map((place) => (
          <React.Fragment key={place.id}>
            <Circle
              center={{ latitude: place.latitude, longitude: place.longitude }}
              radius={place.radiusMeters}
              fillColor={DesignTokens.colors.cyanTint}
              strokeColor={DesignTokens.colors.accentCyan}
              strokeWidth={1.5}
            />
            <Marker
              coordinate={{ latitude: place.latitude, longitude: place.longitude }}
              title={place.name}
              anchor={{ x: 0.5, y: 0.5 }}>
              <View style={styles.placeMarkerBadge}>
                <Ionicons
                  name={(place.icon as keyof typeof Ionicons.glyphMap) || 'shield-checkmark'}
                  size={14}
                  color={DesignTokens.colors.accentCyan}
                />
              </View>
            </Marker>
          </React.Fragment>
        ))}

        {state.myTelemetry.coordinate ? (
          <UserMarker coordinate={state.myTelemetry.coordinate} />
        ) : null}

        {state.activePair && state.peerTelemetry.coordinate ? (
          <PartnerMarker
            coordinate={state.peerTelemetry.coordinate}
            partnerDisplayName={state.partnerDisplayName}
            partnerAvatarUrl={state.partnerAvatarUrl}
            partnerInitials={state.partnerInitials}
            batteryPercent={state.peerTelemetry.batteryPercent}
            motionActivity={state.peerTelemetry.motionActivity ?? 'Stationary'}
          />
        ) : null}

        {state.focusedLocation ? (
          <Marker
            coordinate={{
              latitude: state.focusedLocation.latitude,
              longitude: state.focusedLocation.longitude,
            }}
            title={state.focusedLocation.title}
            description={state.focusedLocation.note}
            anchor={{ x: 0.5, y: 0.5 }}>
            <View style={styles.focusedLocationBadge}>
              <Ionicons name="pin" size={16} color={DesignTokens.colors.bgPrimary} />
            </View>
          </Marker>
        ) : null}
      </MapView>

      {state.focusedLocation ? (
        <View style={styles.focusedBannerContainer}>
          <View style={styles.focusedBannerPill}>
            <Ionicons name="pin" size={14} color={DesignTokens.colors.accentAmber} />
            <Text style={styles.focusedBannerText} numberOfLines={1}>
              {state.focusedLocation.title}
            </Text>
            <TouchableOpacity
              onPress={actions.clearFocusedLocation}
              accessibilityLabel="Clear focused location pin"
              hitSlop={8}>
              <Ionicons name="close" size={15} color={DesignTokens.colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      <BoundaryEventBanner
        event={state.latestBoundaryEvent}
        onDismiss={actions.dismissBoundaryEvent}
      />
    </>
  );
}

const styles = StyleSheet.create({
  map: {
    ...StyleSheet.absoluteFill,
  },
  placeMarkerBadge: {
    width: 28,
    height: 28,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgPrimary,
    borderWidth: 1.5,
    borderColor: DesignTokens.colors.accentCyan,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: DesignTokens.colors.accentCyan,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 3,
  },
  focusedLocationBadge: {
    width: 34,
    height: 34,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentAmber,
    borderWidth: 2,
    borderColor: DesignTokens.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
    elevation: 5,
  },
  focusedBannerContainer: {
    position: 'absolute',
    top: 108,
    left: 0,
    right: 0,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  focusedBannerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
    maxWidth: '80%',
    backgroundColor: DesignTokens.colors.overlayCard,
    borderWidth: 1,
    borderColor: DesignTokens.colors.accentAmber,
    borderRadius: DesignTokens.radii.full,
    paddingHorizontal: DesignTokens.spacing.lg,
    paddingVertical: DesignTokens.spacing.md,
  },
  focusedBannerText: {
    ...DesignTokens.typography.captionBold,
    color: DesignTokens.colors.textPrimary,
    flexShrink: 1,
  },
});
