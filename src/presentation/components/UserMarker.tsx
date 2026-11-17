import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Marker } from 'react-native-maps';
import { DesignTokens } from '../../constants/theme';
import { GeographicCoordinate } from '../../domain/places/place';

export interface UserMarkerProps {
  coordinate: GeographicCoordinate;
}

/**
 * Pure, memoized user location marker ("You").
 * Pre-renders to a static native texture with tracksViewChanges={false}
 * to prevent frame drops on Android Google Maps.
 */
export const UserMarker = React.memo(
  function UserMarker({ coordinate }: UserMarkerProps) {
    return (
      <Marker
        coordinate={coordinate}
        title="You"
        anchor={{ x: 0.5, y: 0.5 }}
        tracksViewChanges={false}
      >
        <View style={styles.userMarkerContainer}>
          <View style={styles.userPulseRing} />
          <View style={styles.userDot}>
            <Text style={styles.markerText}>You</Text>
          </View>
        </View>
      </Marker>
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.coordinate.latitude === nextProps.coordinate.latitude &&
      prevProps.coordinate.longitude === nextProps.coordinate.longitude
    );
  }
);

const styles = StyleSheet.create({
  userMarkerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  userPulseRing: {
    width: 32,
    height: 32,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.cyanBorderSoft,
    position: 'absolute',
  },
  userDot: {
    width: 22,
    height: 22,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentCyan,
    borderWidth: 2,
    borderColor: DesignTokens.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerText: {
    ...DesignTokens.typography.tiny,
    color: DesignTokens.colors.bgPrimary,
  },
});
