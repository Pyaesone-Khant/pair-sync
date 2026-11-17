import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  StatusBar,
  TouchableOpacity,
  Dimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Circle, PROVIDER_GOOGLE } from 'react-native-maps';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useLocationStore } from '../presentation/stores/location-store';
import { PartnerStatusCard } from '../presentation/components/PartnerStatusCard';
import { useCallStore } from '../presentation/stores/call-store';
import { useAuthStore } from '../presentation/stores/auth-store';
import { LocationTrackingStateMachine, LocationStateMode } from '../domain/location/location-state-machine';
import { getSignalingChannel } from '../infrastructure/network/supabase-signaling-channel';
import { HardwareLocationEngine } from '../infrastructure/location/hardware-location-engine';
import { BoundaryEvent } from '../domain/places/boundary-event';
import { BoundaryEventService } from '../application/services/boundary-event-service';
import { BoundaryEventBanner } from '../presentation/components/BoundaryEventBanner';
import { getDatabaseClient } from '../infrastructure/database/database-client';
import { UserMarker } from '../presentation/components/UserMarker';
import { PartnerMarker } from '../presentation/components/PartnerMarker';
import { usePairStore } from '../presentation/stores/pair-store';
import { Pair } from '../domain/pairing/pair';
import { DesignTokens } from '../constants/theme';

const { width, height } = Dimensions.get('window');

interface DemoPlace {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  icon?: string;
}

export default function RadarScreen() {
  const router = useRouter();
  const mapRef = useRef<MapView | null>(null);
  const hasInitiallyCentered = useRef(false);
  const [stateMachine] = useState(() => new LocationTrackingStateMachine());
  const [currentMode, setCurrentMode] = useState<LocationStateMode>(LocationStateMode.Stationary);
  const [latestBoundaryEvent, setLatestBoundaryEvent] = useState<BoundaryEvent | null>(null);
  const [boundaryService] = useState(
    () => new BoundaryEventService(getDatabaseClient().getRepositories().placeRepo)
  );

  const { activePair, loadPair } = usePairStore();
  const [places, setPlaces] = useState<DemoPlace[]>([]);

  const partnerDisplayName = activePair?.peerName || 'Partner';
  const partnerAvatarUrl = activePair?.peerAvatarUrl;
  const partnerInitials = activePair ? activePair.getPeerInitials() : 'P';
  const myAccount = useAuthStore.getState().account;

  const myTelemetry = useLocationStore((state) => state.myTelemetry);
  const peerTelemetry = useLocationStore((state) => state.peerTelemetry);
  const updateMyTelemetry = useLocationStore((state) => state.updateMyTelemetry);
  const updatePeerTelemetry = useLocationStore((state) => state.updatePeerTelemetry);
  const setPeerViewingMe = useLocationStore((state) => state.setPeerViewingMe);

  // Initialize live Supabase blind relay channel
  const [signalingChannel] = useState(() => getSignalingChannel());

  // Dynamically load active pair & places from local SQLite and refresh on tab focus
  useFocusEffect(
    useCallback(() => {
      let mounted = true;

      async function syncData() {
        try {
          await loadPair();
          const stored = await getDatabaseClient().getRepositories().placeRepo.getAllPlaces();
          if (mounted) {
            setPlaces(
              stored.map((p) => ({
                id: p.id,
                name: p.name,
                latitude: p.coordinate.latitude,
                longitude: p.coordinate.longitude,
                radiusMeters: p.radiusMeters,
                icon: p.icon,
              }))
            );
          }

          // Broadcast live viewing state and immediate location ping to partner
          const signaling = getSignalingChannel();
          await signaling.sendPeerGaze(true).catch(() => {});

          const currentTelem = useLocationStore.getState().myTelemetry;
          if (currentTelem.coordinate) {
            await signaling.broadcastLocation({
              latitude: currentTelem.coordinate.latitude,
              longitude: currentTelem.coordinate.longitude,
              batteryPercent: currentTelem.batteryPercent,
              isCharging: currentTelem.isCharging,
              motionActivity: currentTelem.motionActivity,
              timestamp: Date.now(),
            }).catch(() => {});
          }
        } catch (err) {
          console.warn('[RadarScreen] Failed to sync data on focus:', err);
        }
      }

      syncData();

      return () => {
        mounted = false;
        getSignalingChannel().sendPeerGaze(false).catch(() => {});
      };
    }, [loadPair])
  );

  useEffect(() => {
    let unsubscribeLocation: (() => void) | null = null;
    let unsubscribeGaze: (() => void) | null = null;

    if (activePair) {
      const roomJoined = activePair.getPairRoomId();
      signalingChannel.joinPairRoom(roomJoined);

      // Listen for incoming live peer location packets
      unsubscribeLocation = signalingChannel.onLocationReceived((payload) => {
        const motion =
          payload.motionActivity === 'Driving' || payload.motionActivity === 'Walking'
            ? payload.motionActivity
            : 'Stationary';

        updatePeerTelemetry({
          coordinate: { latitude: payload.latitude, longitude: payload.longitude },
          batteryPercent: payload.batteryPercent ?? null,
          isCharging: Boolean(payload.isCharging),
          motionActivity: motion,
        });

        boundaryService.evaluateCoordinateChange('peer', {
          latitude: payload.latitude,
          longitude: payload.longitude,
        });
      });

      // When peer views our location, immediately respond with current telemetry
      unsubscribeGaze = signalingChannel.onPeerGazeReceived((isViewing) => {
        setPeerViewingMe(isViewing);
        if (isViewing) {
          const currentTelem = useLocationStore.getState().myTelemetry;
          if (currentTelem.coordinate) {
            signalingChannel.broadcastLocation({
              latitude: currentTelem.coordinate.latitude,
              longitude: currentTelem.coordinate.longitude,
              batteryPercent: currentTelem.batteryPercent,
              isCharging: currentTelem.isCharging,
              motionActivity: currentTelem.motionActivity,
              timestamp: Date.now(),
            }).catch(() => {});
          }
        }
      });
    }

    // Listen for autonomous geofence boundary events
    const unsubscribeBoundary = boundaryService.onBoundaryEvent((event) => {
      setLatestBoundaryEvent(event);
    });

    // Start physical hardware GPS & Battery tracking engine
    const locationEngine = new HardwareLocationEngine({
      stateMachine,
      signalingPort: signalingChannel,
      platform: Platform.OS,
      onTelemetryUpdated: (telemetry) => {
        const motion =
          telemetry.motionActivity === 'Driving' || telemetry.motionActivity === 'Walking'
            ? telemetry.motionActivity
            : 'Stationary';

        updateMyTelemetry({
          coordinate: telemetry.coordinate,
          batteryPercent: telemetry.batteryPercent ?? null,
          isCharging: Boolean(telemetry.isCharging),
          motionActivity: motion,
        });

        boundaryService.evaluateCoordinateChange('me', telemetry.coordinate);
      },
    });

    locationEngine.start();

    return () => {
      locationEngine.stop();
      if (unsubscribeLocation) unsubscribeLocation();
      if (unsubscribeGaze) unsubscribeGaze();
      unsubscribeBoundary();
    };
  }, [activePair, stateMachine, signalingChannel, boundaryService, updateMyTelemetry, updatePeerTelemetry, setPeerViewingMe]);

  const fitBothInView = () => {
    if (!mapRef.current) return;

    if (myTelemetry.coordinate && peerTelemetry.coordinate) {
      mapRef.current.fitToCoordinates(
        [myTelemetry.coordinate, peerTelemetry.coordinate],
        {
          edgePadding: { top: 120, right: 60, bottom: 320, left: 60 },
          animated: true,
        }
      );
    } else if (myTelemetry.coordinate) {
      centerOnMe();
    }
  };

  const centerOnPartner = () => {
    if (!peerTelemetry.coordinate || !mapRef.current) return;

    mapRef.current.animateToRegion(
      {
        latitude: peerTelemetry.coordinate.latitude,
        longitude: peerTelemetry.coordinate.longitude,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      },
      800
    );
  };

  const centerOnMe = () => {
    if (!myTelemetry.coordinate || !mapRef.current) return;

    mapRef.current.animateToRegion(
      {
        latitude: myTelemetry.coordinate.latitude,
        longitude: myTelemetry.coordinate.longitude,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      },
      800
    );
  };

  const defaultCenter = { latitude: 16.8052, longitude: 96.1561 };
  const userCenter = myTelemetry.coordinate ?? defaultCenter;

  // Automatically center on "You" (current user location) as soon as GPS coordinates are acquired
  useEffect(() => {
    if (myTelemetry.coordinate && mapRef.current && !hasInitiallyCentered.current) {
      hasInitiallyCentered.current = true;
      mapRef.current.animateToRegion(
        {
          latitude: myTelemetry.coordinate.latitude,
          longitude: myTelemetry.coordinate.longitude,
          latitudeDelta: 0.015,
          longitudeDelta: 0.015,
        },
        1000
      );
    }
  }, [myTelemetry.coordinate]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Real Native Interactive Map */}
      <MapView
        ref={mapRef}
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
          latitude: userCenter.latitude,
          longitude: userCenter.longitude,
          latitudeDelta: 0.015,
          longitudeDelta: 0.015,
        }}>
        {/* Safe Places Geofence Circles & Center Markers */}
        {places.map((place) => (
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

        {/* User Marker ("You") */}
        {myTelemetry.coordinate && (
          <UserMarker coordinate={myTelemetry.coordinate} />
        )}

        {/* Partner Marker with Native Animated Coordinate Interpolation */}
        {activePair && peerTelemetry.coordinate && (
          <PartnerMarker
            coordinate={peerTelemetry.coordinate}
            partnerDisplayName={partnerDisplayName}
            partnerAvatarUrl={partnerAvatarUrl}
            partnerInitials={partnerInitials}
            batteryPercent={peerTelemetry.batteryPercent}
            motionActivity={peerTelemetry.motionActivity ?? 'Stationary'}
          />
        )}
      </MapView>

      {/* Autonomous Geofence Boundary Alert Banner */}
      <BoundaryEventBanner
        event={latestBoundaryEvent}
        onDismiss={() => setLatestBoundaryEvent(null)}
      />

      {/* Floating Top Header */}
      <SafeAreaView edges={['top']} style={styles.topOverlayContainer} pointerEvents="box-none">
        <View style={styles.topHeader} pointerEvents="box-none">
          <View style={styles.brandFloatingBadge}>
            <Text style={styles.brandTitle}>PairSync</Text>
          </View>

          <View style={styles.modePill}>
            <Text style={styles.modePillLabel}>Mode:</Text>
            <Text style={styles.modePillValue}>{currentMode}</Text>
          </View>
        </View>
      </SafeAreaView>

      {/* Floating Camera Controls (Right Side) */}
      <View style={styles.floatingControls}>
        <TouchableOpacity
          style={styles.circleBtn}
          onPress={fitBothInView}
          accessibilityLabel="Fit peers in view">
          <Ionicons name="scan-outline" size={20} color={DesignTokens.colors.accentCyan} />
        </TouchableOpacity>

        {activePair && peerTelemetry.coordinate && (
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={centerOnPartner}
            accessibilityLabel="Center on partner">
            <Ionicons name="heart" size={20} color={DesignTokens.colors.accentRose} />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.circleBtn}
          onPress={centerOnMe}
          accessibilityLabel="Center on my location">
          <Ionicons name="navigate" size={20} color={DesignTokens.colors.accentCyan} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.circleBtn}
          onPress={() => router.push('/places')}
          accessibilityLabel="Manage Safe Places">
          <Ionicons name="shield-checkmark-outline" size={20} color={DesignTokens.colors.accentEmerald} />
        </TouchableOpacity>
      </View>

      {/* Bottom Floating Control Panel */}
      <View style={styles.bottomOverlay}>
        {activePair ? (
          <PartnerStatusCard
            partnerName={partnerDisplayName}
            partnerAvatarUrl={partnerAvatarUrl}
            partnerInitials={partnerInitials}
            onInitiateCall={() => {
              const myDisplayName = myAccount?.getDisplayName() || 'Partner';
              const myAvatarUrl = myAccount?.avatarUrl || null;
              const callId = useCallStore.getState().startOutgoingCall(partnerDisplayName, false, partnerAvatarUrl);
              signalingChannel.sendCallSignal({
                type: 'offer',
                callId,
                senderDeviceId: activePair.localDeviceId,
                callerName: myDisplayName,
                callerAvatarUrl: myAvatarUrl,
                isVideo: false,
                timestamp: Date.now(),
              });
            }}
            onOpenChat={() => router.push('/chat')}
          />
        ) : (
          /* Unbonded State Banner */
          <View style={styles.unbondedCard}>
            <View style={styles.unbondedHeaderRow}>
              <View style={styles.unbondedIconBadge}>
                <Ionicons name="link-outline" size={22} color={DesignTokens.colors.accentCyan} />
              </View>
              <View style={styles.unbondedTextCol}>
                <Text style={styles.unbondedTitle}>No Paired Partner</Text>
                <Text style={styles.unbondedSubtitle}>
                  Pair with your partner to share real-time location, safe places alerts, and encrypted chat.
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.pairNowBtn}
              onPress={() => router.push('/pair')}
              activeOpacity={0.85}>
              <Ionicons name="qr-code-outline" size={16} color={DesignTokens.colors.bgPrimary} />
              <Text style={styles.pairNowBtnText}>Start Pairing Ceremony</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
  },
  map: {
    ...StyleSheet.absoluteFill,
  },
  topOverlayContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: DesignTokens.spacing.xl,
    paddingTop: DesignTokens.spacing.compact,
  },
  brandFloatingBadge: {
    backgroundColor: DesignTokens.colors.overlayCardLight,
    paddingHorizontal: DesignTokens.spacing.xl,
    paddingVertical: DesignTokens.spacing.md,
    borderRadius: DesignTokens.radii.xxl,
    borderWidth: 1,
    borderColor: DesignTokens.colors.overlayBorder,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  brandTitle: {
    ...DesignTokens.typography.sectionHeading,
    fontWeight: DesignTokens.typography.weights.extrabold,
    color: DesignTokens.colors.textPrimary,
    letterSpacing: -0.4,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.sm,
    backgroundColor: DesignTokens.colors.overlayCardLight,
    paddingHorizontal: DesignTokens.spacing.lg,
    paddingVertical: DesignTokens.spacing.md,
    borderRadius: DesignTokens.radii.xxl,
    borderWidth: 1,
    borderColor: DesignTokens.colors.overlayBorder,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  modePillLabel: {
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.medium,
    color: DesignTokens.colors.textSecondary,
  },
  modePillValue: {
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.accentCyan,
    textTransform: 'capitalize',
  },
  floatingControls: {
    position: 'absolute',
    right: DesignTokens.spacing.xl,
    top: 130,
    gap: DesignTokens.spacing.base,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.overlayCard,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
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
  bottomOverlay: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 96 : DesignTokens.spacing.xl,
    left: DesignTokens.spacing.xl,
    right: DesignTokens.spacing.xl,
    gap: DesignTokens.spacing.md,
  },
  unbondedCard: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.xl,
    padding: DesignTokens.spacing.card,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    gap: DesignTokens.spacing.lg,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  unbondedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.base,
  },
  unbondedIconBadge: {
    width: 46,
    height: 46,
    borderRadius: DesignTokens.radii.lg,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unbondedTextCol: {
    flex: 1,
  },
  unbondedTitle: {
    ...DesignTokens.typography.bodyLg,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.textPrimary,
    letterSpacing: -0.3,
  },
  unbondedSubtitle: {
    ...DesignTokens.typography.screenSubtitle,
    color: DesignTokens.colors.textSecondary,
    lineHeight: 17,
    marginTop: DesignTokens.spacing.xxs,
  },
  pairNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.accentCyan,
    paddingVertical: DesignTokens.spacing.base,
    borderRadius: DesignTokens.radii.base,
  },
  pairNowBtnText: {
    ...DesignTokens.typography.button,
    color: DesignTokens.colors.bgPrimary,
  },
});
