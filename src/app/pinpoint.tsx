import React, { useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Dimensions,
  StatusBar,
} from 'react-native';
import MapView, { Marker, Circle } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { usePinpointStore } from '../presentation/stores/pinpoint-store';
import { useLocationStore } from '../presentation/stores/location-store';
import { DesignTokens } from '../constants/theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const RADIUS_OPTIONS = [50, 100, 150, 250, 500];

export default function PinpointScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const mapRef = useRef<MapView | null>(null);

  const {
    initialCoordinate,
    currentCoordinate,
    radiusMeters,
    placeName,
    setCoordinate,
    setRadiusMeters,
    confirmPinpoint,
    closePinpoint,
  } = usePinpointStore();

  const myTelemetry = useLocationStore((state) => state.myTelemetry);

  const handleConfirm = () => {
    confirmPinpoint();
    if (router.canGoBack()) {
      router.back();
    }
  };

  const handleClose = () => {
    closePinpoint();
    if (router.canGoBack()) {
      router.back();
    }
  };

  const handleSnapToMyGPS = () => {
    const userCoord = myTelemetry.coordinate;
    if (userCoord && mapRef.current) {
      setCoordinate(userCoord);
      mapRef.current.animateToRegion(
        {
          latitude: userCoord.latitude,
          longitude: userCoord.longitude,
          latitudeDelta: 0.008,
          longitudeDelta: 0.008,
        },
        400
      );
    }
  };

  const handleCenterOnMarker = () => {
    if (mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: currentCoordinate.latitude,
          longitude: currentCoordinate.longitude,
          latitudeDelta: 0.008,
          longitudeDelta: 0.008,
        },
        400
      );
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Fullscreen MapKit Interactive View (identical to Radar Screen) */}
      <MapView
        ref={mapRef}
        style={styles.map}
        userInterfaceStyle="dark"
        initialRegion={{
          latitude: initialCoordinate.latitude,
          longitude: initialCoordinate.longitude,
          latitudeDelta: 0.008,
          longitudeDelta: 0.008,
        }}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        pitchEnabled={true}
        rotateEnabled={true}
        scrollEnabled={true}
        zoomEnabled={true}
        onPress={(e) => {
          setCoordinate(e.nativeEvent.coordinate);
        }}
        onLongPress={(e) => {
          setCoordinate(e.nativeEvent.coordinate);
        }}>
        {/* Geofence Perimeter Circle */}
        <Circle
          center={currentCoordinate}
          radius={radiusMeters}
          fillColor={DesignTokens.colors.cyanTintStrong}
          strokeColor={DesignTokens.colors.accentCyan}
          strokeWidth={2}
        />

        {/* Draggable Native Marker (No custom children -> MKMarkerAnnotationView allows dragging) */}
        <Marker
          coordinate={currentCoordinate}
          draggable
          pinColor={DesignTokens.colors.accentCyan}
          onDragEnd={(e) => {
            setCoordinate(e.nativeEvent.coordinate);
          }}
        />
      </MapView>

      {/* Floating Top Header */}
      <View style={[styles.topHeader, { top: insets.top + DesignTokens.spacing.md }]}>
        <TouchableOpacity
          style={styles.iconCircleBtn}
          onPress={handleClose}
          activeOpacity={0.7}
          accessibilityLabel="Back and Cancel">
          <Ionicons name="chevron-back" size={22} color={DesignTokens.colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {placeName ? placeName : 'Pinpoint Location'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {currentCoordinate.latitude.toFixed(4)}°, {currentCoordinate.longitude.toFixed(4)}°
          </Text>
        </View>

        <TouchableOpacity
          style={styles.doneBtn}
          onPress={handleConfirm}
          activeOpacity={0.8}
          accessibilityLabel="Done">
          <Ionicons name="checkmark" size={16} color={DesignTokens.colors.bgPrimary} />
          <Text style={styles.doneBtnText}>Done</Text>
        </TouchableOpacity>
      </View>

      {/* Floating Center / GPS Quick Actions */}
      <View style={[styles.floatingSideControls, { bottom: insets.bottom + 195 }]}>
        <TouchableOpacity
          style={styles.sideFab}
          onPress={handleCenterOnMarker}
          activeOpacity={0.7}
          accessibilityLabel="Center on Marker">
          <Ionicons name="locate" size={20} color={DesignTokens.colors.accentCyan} />
        </TouchableOpacity>

        {myTelemetry.coordinate && (
          <TouchableOpacity
            style={styles.sideFab}
            onPress={handleSnapToMyGPS}
            activeOpacity={0.7}
            accessibilityLabel="Snap to Current GPS">
            <Ionicons name="navigate" size={18} color={DesignTokens.colors.accentEmerald} />
          </TouchableOpacity>
        )}
      </View>

      {/* Floating Bottom Card */}
      <View style={[styles.bottomCard, { bottom: insets.bottom + DesignTokens.spacing.base }]}>
        {/* Radius Header */}
        <View style={styles.radiusHeaderRow}>
          <View style={styles.radiusTitleLeft}>
            <Ionicons name="radio-outline" size={16} color={DesignTokens.colors.accentCyan} />
            <Text style={styles.radiusTitle}>Geofence Radius</Text>
          </View>
          <Text style={styles.radiusValueText}>{radiusMeters} meters</Text>
        </View>

        {/* Radius Chips */}
        <View style={styles.radiusChipsRow}>
          {RADIUS_OPTIONS.map((r) => {
            const isSelected = radiusMeters === r;
            return (
              <TouchableOpacity
                key={r}
                style={[styles.radiusChip, isSelected && styles.radiusChipActive]}
                onPress={() => setRadiusMeters(r)}
                activeOpacity={0.7}>
                <Text
                  style={[
                    styles.radiusChipText,
                    isSelected && styles.radiusChipTextActive,
                  ]}>
                  {r}m
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Quick Gesture Guide Tips */}
        <View style={styles.guideRow}>
          <View style={styles.guideItem}>
            <Ionicons name="finger-print-outline" size={13} color={DesignTokens.colors.textSecondary} />
            <Text style={styles.guideText}>Tap to place</Text>
          </View>
          <Text style={styles.guideDivider}>•</Text>
          <View style={styles.guideItem}>
            <Ionicons name="move" size={13} color={DesignTokens.colors.textSecondary} />
            <Text style={styles.guideText}>Drag pin</Text>
          </View>
          <Text style={styles.guideDivider}>•</Text>
          <View style={styles.guideItem}>
            <Ionicons name="expand-outline" size={13} color={DesignTokens.colors.textSecondary} />
            <Text style={styles.guideText}>Pinch to zoom</Text>
          </View>
        </View>

        {/* Big Confirm Button */}
        <TouchableOpacity
          style={styles.primaryConfirmBtn}
          onPress={handleConfirm}
          activeOpacity={0.8}
          accessibilityLabel="Confirm Geofence Perimeter">
          <Ionicons name="shield-checkmark" size={18} color={DesignTokens.colors.bgPrimary} />
          <Text style={styles.primaryConfirmBtnText}>Confirm Geofence Perimeter</Text>
        </TouchableOpacity>
      </View>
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
  topHeader: {
    position: 'absolute',
    left: DesignTokens.spacing.xl,
    right: DesignTokens.spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: DesignTokens.colors.overlayFloating,
    paddingHorizontal: DesignTokens.spacing.base,
    paddingVertical: DesignTokens.spacing.compact,
    borderRadius: DesignTokens.radii.pill,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: DesignTokens.spacing.compact,
  },
  headerTitle: {
    ...DesignTokens.typography.bodyBold,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.textPrimary,
  },
  headerSubtitle: {
    ...DesignTokens.typography.meta,
    color: DesignTokens.colors.accentCyan,
    marginTop: DesignTokens.spacing.xxs,
  },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    backgroundColor: DesignTokens.colors.accentCyan,
    paddingHorizontal: DesignTokens.spacing.lg,
    paddingVertical: DesignTokens.spacing.md,
    borderRadius: DesignTokens.radii.xl,
    shadowColor: DesignTokens.colors.accentCyan,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  doneBtnText: {
    ...DesignTokens.typography.button,
    color: DesignTokens.colors.bgPrimary,
  },
  floatingSideControls: {
    position: 'absolute',
    right: DesignTokens.spacing.xl,
    gap: DesignTokens.spacing.compact,
  },
  sideFab: {
    width: 44,
    height: 44,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.overlayFloating,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  bottomCard: {
    position: 'absolute',
    left: DesignTokens.spacing.xl,
    right: DesignTokens.spacing.xl,
    backgroundColor: DesignTokens.colors.overlayFloatingStrong,
    borderRadius: DesignTokens.radii.modal,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    padding: DesignTokens.spacing.xl,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 10,
  },
  radiusHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: DesignTokens.spacing.base,
  },
  radiusTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.sm,
  },
  radiusTitle: {
    ...DesignTokens.typography.label,
    color: DesignTokens.colors.textPrimary,
  },
  radiusValueText: {
    ...DesignTokens.typography.button,
    color: DesignTokens.colors.accentCyan,
  },
  radiusChipsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: DesignTokens.spacing.md,
    marginBottom: DesignTokens.spacing.base,
  },
  radiusChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderRadius: DesignTokens.radii.base,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
  },
  radiusChipActive: {
    backgroundColor: DesignTokens.colors.accentCyan,
    borderColor: DesignTokens.colors.accentCyan,
  },
  radiusChipText: {
    ...DesignTokens.typography.captionBold,
    color: DesignTokens.colors.textSecondary,
  },
  radiusChipTextActive: {
    color: DesignTokens.colors.bgPrimary,
    fontWeight: DesignTokens.typography.weights.bold,
  },
  guideRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
    paddingVertical: DesignTokens.spacing.sm,
    marginBottom: DesignTokens.spacing.base,
  },
  guideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
  },
  guideText: {
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.medium,
    color: DesignTokens.colors.textSecondary,
  },
  guideDivider: {
    ...DesignTokens.typography.micro,
    fontWeight: DesignTokens.typography.weights.regular,
    color: DesignTokens.colors.textDim,
  },
  primaryConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.accentCyan,
    paddingVertical: DesignTokens.spacing.lg,
    borderRadius: DesignTokens.radii.card,
    shadowColor: DesignTokens.colors.accentCyan,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  primaryConfirmBtnText: {
    ...DesignTokens.typography.bodyBold,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.bgPrimary,
  },
});
