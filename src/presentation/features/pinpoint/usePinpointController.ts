import { useCallback, useRef } from 'react';
import MapView from 'react-native-maps';
import { useRouter } from 'expo-router';
import { GeographicCoordinate } from '@/domain/places/place';
import { useLocationStore } from '@/presentation/stores/location-store';
import { usePinpointStore } from '@/presentation/stores/pinpoint-store';

export interface PinpointControllerContract {
  state: {
    initialCoordinate: GeographicCoordinate;
    currentCoordinate: GeographicCoordinate;
    radiusMeters: number;
    title: string;
    hasUserCoordinate: boolean;
  };
  actions: {
    setCoordinate: (coord: GeographicCoordinate) => void;
    setRadiusMeters: (radius: number) => void;
    confirm: () => void;
    cancel: () => void;
    snapToMyGPS: () => void;
    centerOnMarker: () => void;
  };
  meta: {
    mapRef: React.RefObject<MapView | null>;
  };
}

/**
 * Headless controller hook for precision geofence pinpointing.
 * Subscribes only to boolean GPS availability (`rerender-derived-state`) and reads coordinates
 * lazily inside `snapToMyGPS` (`rerender-defer-reads`) so live GPS ticks never re-render the HUD.
 */
export function usePinpointController(): PinpointControllerContract {
  const router = useRouter();
  const mapRef = useRef<MapView | null>(null);

  const initialCoordinate = usePinpointStore((state) => state.initialCoordinate);
  const currentCoordinate = usePinpointStore((state) => state.currentCoordinate);
  const radiusMeters = usePinpointStore((state) => state.radiusMeters);
  const placeName = usePinpointStore((state) => state.placeName);
  const setCoordinate = usePinpointStore((state) => state.setCoordinate);
  const setRadiusMeters = usePinpointStore((state) => state.setRadiusMeters);
  const confirmPinpoint = usePinpointStore((state) => state.confirmPinpoint);
  const closePinpoint = usePinpointStore((state) => state.closePinpoint);

  const hasUserCoordinate = useLocationStore((state) => Boolean(state.myTelemetry.coordinate));

  const confirm = useCallback(() => {
    confirmPinpoint();
    if (router.canGoBack()) {
      router.back();
    }
  }, [confirmPinpoint, router]);

  const cancel = useCallback(() => {
    closePinpoint();
    if (router.canGoBack()) {
      router.back();
    }
  }, [closePinpoint, router]);

  const animateToCoordinate = useCallback((coord: GeographicCoordinate) => {
    mapRef.current?.animateToRegion(
      {
        latitude: coord.latitude,
        longitude: coord.longitude,
        latitudeDelta: 0.008,
        longitudeDelta: 0.008,
      },
      400
    );
  }, []);

  const snapToMyGPS = useCallback(() => {
    const userCoord = useLocationStore.getState().myTelemetry.coordinate;
    if (!userCoord) return;
    setCoordinate(userCoord);
    animateToCoordinate(userCoord);
  }, [setCoordinate, animateToCoordinate]);

  const centerOnMarker = useCallback(() => {
    const markerCoord = usePinpointStore.getState().currentCoordinate;
    animateToCoordinate(markerCoord);
  }, [animateToCoordinate]);

  return {
    state: {
      initialCoordinate,
      currentCoordinate,
      radiusMeters,
      title: placeName ? placeName : 'Pinpoint Location',
      hasUserCoordinate,
    },
    actions: {
      setCoordinate,
      setRadiusMeters,
      confirm,
      cancel,
      snapToMyGPS,
      centerOnMarker,
    },
    meta: {
      mapRef,
    },
  };
}
