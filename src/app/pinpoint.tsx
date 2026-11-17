import React from 'react';
import { Dimensions, StatusBar, StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DesignTokens } from '@/constants/theme';
import { PinpointHeader } from '@/presentation/features/pinpoint/PinpointHeader';
import { PinpointRadiusCard } from '@/presentation/features/pinpoint/PinpointRadiusCard';
import { PinpointSideControls } from '@/presentation/features/pinpoint/PinpointSideControls';
import { usePinpointController } from '@/presentation/features/pinpoint/usePinpointController';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

/**
 * Fullscreen Geofence Precision Pinpoint Screen.
 * Composes floating HUD overlays backed by `usePinpointController`.
 */
export default function PinpointScreen() {
  const insets = useSafeAreaInsets();
  const { state, actions, meta } = usePinpointController();

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <MapView
        ref={meta.mapRef}
        style={styles.map}
        userInterfaceStyle="dark"
        initialRegion={{
          latitude: state.initialCoordinate.latitude,
          longitude: state.initialCoordinate.longitude,
          latitudeDelta: 0.008,
          longitudeDelta: 0.008,
        }}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        pitchEnabled
        rotateEnabled
        scrollEnabled
        zoomEnabled
        onPress={(e) => actions.setCoordinate(e.nativeEvent.coordinate)}
        onLongPress={(e) => actions.setCoordinate(e.nativeEvent.coordinate)}>
        <Circle
          center={state.currentCoordinate}
          radius={state.radiusMeters}
          fillColor={DesignTokens.colors.cyanTintStrong}
          strokeColor={DesignTokens.colors.accentCyan}
          strokeWidth={2}
        />

        <Marker
          coordinate={state.currentCoordinate}
          draggable
          pinColor={DesignTokens.colors.accentCyan}
          onDragEnd={(e) => actions.setCoordinate(e.nativeEvent.coordinate)}
        />
      </MapView>

      <PinpointHeader
        topOffset={insets.top + DesignTokens.spacing.md}
        title={state.title}
        coordinate={state.currentCoordinate}
        onBack={actions.cancel}
        onDone={actions.confirm}
      />

      <PinpointSideControls
        bottomOffset={insets.bottom + 195}
        hasUserCoordinate={state.hasUserCoordinate}
        onCenterMarker={actions.centerOnMarker}
        onSnapToGPS={actions.snapToMyGPS}
      />

      <PinpointRadiusCard
        bottomOffset={insets.bottom + DesignTokens.spacing.base}
        radiusMeters={state.radiusMeters}
        onSelectRadius={actions.setRadiusMeters}
        onConfirm={actions.confirm}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: DesignTokens.colors.bgPrimary,
    zIndex: 99999,
  },
  map: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    position: 'absolute',
    top: 0,
    left: 0,
  },
});
