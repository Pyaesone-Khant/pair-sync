import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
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
              fillColor={DesignTokens.colors.cyanTintStrong}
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
      </MapView>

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
});
