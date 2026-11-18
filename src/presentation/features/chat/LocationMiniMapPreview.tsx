import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';

/**
 * Props for {@link LocationMiniMapPreview}.
 */
export interface LocationMiniMapPreviewProps {
  latitude: number;
  longitude: number;
  iconName?: string;
  height?: number;
  liteMode?: boolean;
}

/**
 * Shared read-only, non-interactive MapView snapshot used by both the Chat mini-map card
 * and the GPS-locked Share Preview Sheet so pin coordinates stay consistent and uneditable.
 */
export function LocationMiniMapPreview({
  latitude,
  longitude,
  iconName = 'location',
  height = 136,
  liteMode = Platform.OS === 'android',
}: LocationMiniMapPreviewProps) {
  return (
    <View style={[styles.mapFrame, { height }]} pointerEvents="none">
      <MapView
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        style={styles.map}
        userInterfaceStyle="dark"
        liteMode={liteMode}
        region={{
          latitude,
          longitude,
          latitudeDelta: 0.0045,
          longitudeDelta: 0.0045,
        }}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        showsCompass={false}
        showsScale={false}
        showsMyLocationButton={false}
        pointerEvents="none">
        <Marker coordinate={{ latitude, longitude }} anchor={{ x: 0.5, y: 0.5 }}>
          <View style={styles.markerOuter}>
            <View style={styles.markerInner}>
              <Ionicons
                name={iconName as keyof typeof Ionicons.glyphMap}
                size={13}
                color={DesignTokens.colors.bgPrimary}
              />
            </View>
          </View>
        </Marker>
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  mapFrame: {
    width: '100%',
    backgroundColor: DesignTokens.colors.bgPrimary,
    overflow: 'hidden',
    position: 'relative',
  },
  map: {
    ...StyleSheet.absoluteFill,
  },
  markerOuter: {
    width: 34,
    height: 34,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.cyanTint,
    borderWidth: 1.5,
    borderColor: DesignTokens.colors.accentCyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerInner: {
    width: 22,
    height: 22,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentCyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
