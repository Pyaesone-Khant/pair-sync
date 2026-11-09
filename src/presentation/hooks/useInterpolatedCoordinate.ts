import { useRef, useEffect } from 'react';
import { AnimatedRegion } from 'react-native-maps';
import { GeographicCoordinate } from '../../domain/places/place';

/**
 * Custom React hook returning a react-native-maps AnimatedRegion.
 * Updates smoothly over durationMs using native Animated timing without
 * forcing React re-renders or saturating the JS thread.
 * Strictly adheres to ADR 0007.
 */
export function useInterpolatedCoordinate(
  targetCoordinate: GeographicCoordinate | null,
  durationMs: number = 1000
): AnimatedRegion | null {
  const animatedRegionRef = useRef<AnimatedRegion | null>(null);

  if (!animatedRegionRef.current && targetCoordinate) {
    animatedRegionRef.current = new AnimatedRegion({
      latitude: targetCoordinate.latitude,
      longitude: targetCoordinate.longitude,
      latitudeDelta: 0,
      longitudeDelta: 0,
    });
  }

  useEffect(() => {
    if (!targetCoordinate) return;

    if (!animatedRegionRef.current) {
      animatedRegionRef.current = new AnimatedRegion({
        latitude: targetCoordinate.latitude,
        longitude: targetCoordinate.longitude,
        latitudeDelta: 0,
        longitudeDelta: 0,
      });
      return;
    }

    const animation = animatedRegionRef.current.timing({
      toValue: 0,
      latitude: targetCoordinate.latitude,
      longitude: targetCoordinate.longitude,
      latitudeDelta: 0,
      longitudeDelta: 0,
      duration: durationMs,
      useNativeDriver: false,
    });

    animation.start();

    return () => {
      animation.stop();
    };
  }, [targetCoordinate?.latitude, targetCoordinate?.longitude, durationMs]);

  return animatedRegionRef.current;
}
