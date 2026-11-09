import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Marker } from 'react-native-maps';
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
    borderRadius: 16,
    backgroundColor: 'rgba(56, 189, 248, 0.25)',
    position: 'absolute',
  },
  userDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#38BDF8',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#0B0F17',
  },
});
