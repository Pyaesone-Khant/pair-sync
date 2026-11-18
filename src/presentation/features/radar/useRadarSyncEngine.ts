import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type MapView from 'react-native-maps';
import { useFocusEffect } from 'expo-router';
import { Pair } from '@/domain/pairing/pair';
import { BoundaryEvent } from '@/domain/places/boundary-event';
import {
  LocationStateMode,
  LocationTrackingStateMachine,
} from '@/domain/location/location-state-machine';
import { BoundaryEventService } from '@/application/services/boundary-event-service';
import { getDatabaseClient } from '@/infrastructure/database/database-client';
import { HardwareLocationEngine } from '@/infrastructure/location/hardware-location-engine';
import { getSignalingChannel } from '@/infrastructure/network/supabase-signaling-channel';
import {
  DeviceTelemetry,
  FocusedLocationTarget,
  MotionActivityType,
  useLocationStore,
} from '@/presentation/stores/location-store';
import { usePairStore } from '@/presentation/stores/pair-store';

/**
 * Lightweight Safe Place projection formatted for Radar map overlays.
 */
export interface RadarPlaceItem {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  icon?: string;
}

/**
 * Reactive state exposed by {@link useRadarSyncEngine} to Radar UI components.
 */
export interface RadarSyncState {
  activePair: Pair | null;
  places: RadarPlaceItem[];
  currentMode: LocationStateMode;
  latestBoundaryEvent: BoundaryEvent | null;
  myTelemetry: DeviceTelemetry;
  peerTelemetry: DeviceTelemetry;
  initialCenter: { latitude: number; longitude: number };
  partnerDisplayName: string;
  partnerAvatarUrl?: string | null;
  partnerInitials: string;
  hasPartnerCoordinate: boolean;
  focusedLocation: FocusedLocationTarget | null;
}

/**
 * Camera and notification action callbacks exposed by {@link useRadarSyncEngine}.
 */
export interface RadarSyncActions {
  fitBothInView: () => void;
  centerOnPartner: () => void;
  centerOnMe: () => void;
  dismissBoundaryEvent: () => void;
  clearFocusedLocation: () => void;
}

/**
 * Non-serializable references managed by {@link useRadarSyncEngine}.
 */
export interface RadarSyncMeta {
  mapRef: React.RefObject<MapView | null>;
}

/**
 * Unified contract for Radar telemetry synchronization, geofence alerts, and map controls.
 */
export interface RadarSyncEngineResult {
  state: RadarSyncState;
  actions: RadarSyncActions;
  meta: RadarSyncMeta;
}

const DEFAULT_RADAR_CENTER = { latitude: 16.8052, longitude: 96.1561 };

function normalizeMotionActivity(value: unknown): MotionActivityType {
  if (value === 'Driving' || value === 'Walking') {
    return value;
  }
  return 'Stationary';
}

function broadcastCurrentTelemetry(
  signaling: ReturnType<typeof getSignalingChannel>
): Promise<void> {
  const currentTelem = useLocationStore.getState().myTelemetry;
  if (!currentTelem.coordinate) {
    return Promise.resolve();
  }

  return signaling
    .broadcastLocation({
      latitude: currentTelem.coordinate.latitude,
      longitude: currentTelem.coordinate.longitude,
      batteryPercent: currentTelem.batteryPercent,
      isCharging: currentTelem.isCharging,
      motionActivity: currentTelem.motionActivity,
      timestamp: Date.now(),
    })
    .catch(() => {});
}

/**
 * Orchestrates Radar focus synchronization (pair + Safe Places), live Supabase
 * location/gaze signaling, hardware GPS lifecycle, geofence boundary alerts, and
 * deferred-read camera centering helpers.
 */
export function useRadarSyncEngine(): RadarSyncEngineResult {
  const mapRef = useRef<MapView | null>(null);
  const hasInitiallyCentered = useRef(false);

  const [stateMachine] = useState(() => new LocationTrackingStateMachine());
  const [currentMode] = useState<LocationStateMode>(LocationStateMode.Stationary);
  const [latestBoundaryEvent, setLatestBoundaryEvent] = useState<BoundaryEvent | null>(null);
  const [boundaryService] = useState(
    () => new BoundaryEventService(getDatabaseClient().getRepositories().placeRepo)
  );
  const [places, setPlaces] = useState<RadarPlaceItem[]>([]);
  const [signalingChannel] = useState(() => getSignalingChannel());

  const activePair = usePairStore((state) => state.activePair);
  const loadPair = usePairStore((state) => state.loadPair);

  const myTelemetry = useLocationStore((state) => state.myTelemetry);
  const peerTelemetry = useLocationStore((state) => state.peerTelemetry);
  const focusedLocation = useLocationStore((state) => state.focusedLocation);
  const updateMyTelemetry = useLocationStore((state) => state.updateMyTelemetry);
  const updatePeerTelemetry = useLocationStore((state) => state.updatePeerTelemetry);
  const setPeerViewingMe = useLocationStore((state) => state.setPeerViewingMe);
  const setFocusedLocation = useLocationStore((state) => state.setFocusedLocation);

  // Sync active pair & saved Safe Places in parallel whenever the Radar tab focuses.
  useFocusEffect(
    useCallback(() => {
      let mounted = true;

      async function syncData(): Promise<void> {
        try {
          const [, stored] = await Promise.all([
            loadPair(),
            getDatabaseClient().getRepositories().placeRepo.getAllPlaces(),
          ]);

          if (mounted) {
            setPlaces(
              stored.map((place) => ({
                id: place.id,
                name: place.name,
                latitude: place.coordinate.latitude,
                longitude: place.coordinate.longitude,
                radiusMeters: place.radiusMeters,
                icon: place.icon,
              }))
            );
          }

          const signaling = getSignalingChannel();
          await signaling.sendPeerGaze(true).catch(() => {});
          await broadcastCurrentTelemetry(signaling);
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

  // Manage live room signaling, geofence evaluation, and physical GPS/battery tracking.
  useEffect(() => {
    let unsubscribeLocation: (() => void) | null = null;
    let unsubscribeGaze: (() => void) | null = null;

    if (activePair) {
      signalingChannel.joinPairRoom(activePair.getPairRoomId());

      unsubscribeLocation = signalingChannel.onLocationReceived((payload) => {
        updatePeerTelemetry({
          coordinate: { latitude: payload.latitude, longitude: payload.longitude },
          batteryPercent: payload.batteryPercent ?? null,
          isCharging: Boolean(payload.isCharging),
          motionActivity: normalizeMotionActivity(payload.motionActivity),
        });

        boundaryService.evaluateCoordinateChange('peer', {
          latitude: payload.latitude,
          longitude: payload.longitude,
        });
      });

      unsubscribeGaze = signalingChannel.onPeerGazeReceived((isViewing) => {
        setPeerViewingMe(isViewing);
        if (isViewing) {
          broadcastCurrentTelemetry(signalingChannel);
        }
      });
    }

    const unsubscribeBoundary = boundaryService.onBoundaryEvent((event) => {
      setLatestBoundaryEvent(event);
    });

    const locationEngine = new HardwareLocationEngine({
      stateMachine,
      signalingPort: signalingChannel,
      platform: Platform.OS,
      onTelemetryUpdated: (telemetry) => {
        updateMyTelemetry({
          coordinate: telemetry.coordinate,
          batteryPercent: telemetry.batteryPercent ?? null,
          isCharging: Boolean(telemetry.isCharging),
          motionActivity: normalizeMotionActivity(telemetry.motionActivity),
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
  }, [
    activePair,
    stateMachine,
    signalingChannel,
    boundaryService,
    updateMyTelemetry,
    updatePeerTelemetry,
    setPeerViewingMe,
  ]);

  // Focus map when user opens a shared chat location card on Radar.
  useEffect(() => {
    if (!focusedLocation || !mapRef.current) return;
    hasInitiallyCentered.current = true;
    mapRef.current.animateToRegion(
      {
        latitude: focusedLocation.latitude,
        longitude: focusedLocation.longitude,
        latitudeDelta: 0.008,
        longitudeDelta: 0.008,
      },
      700
    );
  }, [focusedLocation]);

  // Center map once when initial local GPS fix arrives.
  useEffect(() => {
    if (
      myTelemetry.coordinate &&
      mapRef.current &&
      !hasInitiallyCentered.current &&
      !focusedLocation
    ) {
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
  }, [myTelemetry.coordinate, focusedLocation]);

  // Read telemetry lazily inside camera callbacks so action references remain stable across GPS ticks.
  const centerOnMe = useCallback(() => {
    const coordinate = useLocationStore.getState().myTelemetry.coordinate;
    if (!coordinate || !mapRef.current) return;

    mapRef.current.animateToRegion(
      {
        latitude: coordinate.latitude,
        longitude: coordinate.longitude,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      },
      800
    );
  }, []);

  const centerOnPartner = useCallback(() => {
    const coordinate = useLocationStore.getState().peerTelemetry.coordinate;
    if (!coordinate || !mapRef.current) return;

    mapRef.current.animateToRegion(
      {
        latitude: coordinate.latitude,
        longitude: coordinate.longitude,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      },
      800
    );
  }, []);

  const fitBothInView = useCallback(() => {
    if (!mapRef.current) return;
    const { myTelemetry: myCurrent, peerTelemetry: peerCurrent } = useLocationStore.getState();

    if (myCurrent.coordinate && peerCurrent.coordinate) {
      mapRef.current.fitToCoordinates([myCurrent.coordinate, peerCurrent.coordinate], {
        edgePadding: { top: 120, right: 60, bottom: 320, left: 60 },
        animated: true,
      });
    } else if (myCurrent.coordinate) {
      centerOnMe();
    }
  }, [centerOnMe]);

  const dismissBoundaryEvent = useCallback(() => {
    setLatestBoundaryEvent(null);
  }, []);

  const clearFocusedLocation = useCallback(() => {
    setFocusedLocation(null);
  }, [setFocusedLocation]);

  return {
    state: {
      activePair,
      places,
      currentMode,
      latestBoundaryEvent,
      myTelemetry,
      peerTelemetry,
      initialCenter: focusedLocation ?? myTelemetry.coordinate ?? DEFAULT_RADAR_CENTER,
      partnerDisplayName: activePair?.peerName || 'Partner',
      partnerAvatarUrl: activePair?.peerAvatarUrl,
      partnerInitials: activePair ? activePair.getPeerInitials() : 'P',
      hasPartnerCoordinate: Boolean(activePair && peerTelemetry.coordinate),
      focusedLocation,
    },
    actions: {
      fitBothInView,
      centerOnPartner,
      centerOnMe,
      dismissBoundaryEvent,
      clearFocusedLocation,
    },
    meta: {
      mapRef,
    },
  };
}
