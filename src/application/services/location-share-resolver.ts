import type { LocationSharePayload } from '../../domain/messaging/location-share';
import type { GeographicCoordinate, Place } from '../../domain/places/place';
import type { IPlaceRepository } from '../ports/repositories';

/**
 * GPS snapshot fix captured from the local device location provider.
 */
export interface LocationSnapshotFix {
  coordinate: GeographicCoordinate;
  accuracyMeters?: number | null;
}

/**
 * Human-readable reverse-geocoded place label components.
 */
export interface GeocodedPlaceLabel {
  title?: string;
  subtitle?: string;
}

/**
 * Application boundary port for reading a one-shot GPS snapshot and reverse-geocoding
 * coordinates into street/neighborhood labels without binding application logic to Expo SDKs.
 */
export interface ILocationSnapshotGateway {
  getCurrentPosition(): Promise<LocationSnapshotFix | null>;
  reverseGeocode(coordinate: GeographicCoordinate): Promise<GeocodedPlaceLabel | null>;
}

/**
 * Dependencies required to resolve a truthful, read-only current GPS location share draft.
 */
export interface ResolveCurrentLocationShareParams {
  cachedCoordinate?: GeographicCoordinate | null;
  placeRepository: Pick<IPlaceRepository, 'getAllPlaces'>;
  gateway: ILocationSnapshotGateway;
  now?: () => number;
}

/**
 * Formats coordinates into compact degree notation used as a truthful offline fallback.
 */
export function formatCompactCoordinate(coordinate: GeographicCoordinate): string {
  return `${coordinate.latitude.toFixed(4)}°, ${coordinate.longitude.toFixed(4)}°`;
}

function appendAccuracySuffix(
  base: string | undefined,
  accuracyMeters: number | null | undefined
): string | undefined {
  const accuracyText =
    typeof accuracyMeters === 'number' && Number.isFinite(accuracyMeters) && accuracyMeters >= 0
      ? `±${Math.round(accuracyMeters)}m`
      : null;

  if (base && accuracyText) {
    return `${base} · ${accuracyText}`;
  }
  if (base) {
    return base;
  }
  return accuracyText ?? undefined;
}

function buildSafePlaceSubtitle(
  geocoded: GeocodedPlaceLabel | null,
  accuracyMeters: number | null | undefined
): string {
  const parts = [geocoded?.title?.trim(), geocoded?.subtitle?.trim()].filter(
    (part): part is string => Boolean(part)
  );
  const address = parts.length > 0 ? parts.join(', ') : 'Safe Place';
  return appendAccuracySuffix(address, accuracyMeters) ?? 'Safe Place';
}

function findMatchingSafePlace(
  places: Place[],
  coordinate: GeographicCoordinate
): Place | undefined {
  return places.find((place) => place.containsCoordinate(coordinate));
}

/**
 * Captures the user's current live GPS coordinate (falling back to cached telemetry if needed)
 * and resolves a read-only title/subtitle by checking saved Safe Places first, then reverse
 * geocoding, so shared chat cards always reflect the user's actual present position.
 */
export async function resolveCurrentLocationShare({
  cachedCoordinate = null,
  placeRepository,
  gateway,
  now = Date.now,
}: ResolveCurrentLocationShareParams): Promise<LocationSharePayload | null> {
  let fix: LocationSnapshotFix | null = null;
  try {
    fix = await gateway.getCurrentPosition();
  } catch {
    fix = null;
  }

  const coordinate = fix?.coordinate ?? cachedCoordinate;
  if (!coordinate) {
    return null;
  }

  const accuracyMeters = fix?.accuracyMeters ?? undefined;
  const capturedAt = now();

  const [places, geocoded] = await Promise.all([
    placeRepository.getAllPlaces().catch(() => [] as Place[]),
    gateway.reverseGeocode(coordinate).catch(() => null),
  ]);

  const matchedPlace = findMatchingSafePlace(places, coordinate);

  if (matchedPlace) {
    const payload: LocationSharePayload = {
      latitude: coordinate.latitude,
      longitude: coordinate.longitude,
      title: matchedPlace.name,
      subtitle: buildSafePlaceSubtitle(geocoded, accuracyMeters),
      placeId: matchedPlace.id,
      placeIcon: matchedPlace.icon,
      capturedAt,
    };
    if (typeof accuracyMeters === 'number') {
      payload.accuracyMeters = accuracyMeters;
    }
    return payload;
  }

  const resolvedTitle = geocoded?.title?.trim() || 'Current Location';
  const baseSubtitle = geocoded?.subtitle?.trim() || formatCompactCoordinate(coordinate);
  const subtitle = appendAccuracySuffix(baseSubtitle, accuracyMeters);

  const payload: LocationSharePayload = {
    latitude: coordinate.latitude,
    longitude: coordinate.longitude,
    title: resolvedTitle,
    capturedAt,
  };
  if (subtitle) {
    payload.subtitle = subtitle;
  }
  if (typeof accuracyMeters === 'number') {
    payload.accuracyMeters = accuracyMeters;
  }

  return payload;
}
