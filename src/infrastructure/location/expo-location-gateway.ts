import type {
  GeocodedPlaceLabel,
  ILocationSnapshotGateway,
  LocationSnapshotFix,
} from '@/application/services/location-share-resolver';
import type { GeographicCoordinate } from '@/domain/places/place';

export interface GeocodedAddressCandidate {
  name?: string | null;
  streetNumber?: string | null;
  street?: string | null;
  district?: string | null;
  subregion?: string | null;
  city?: string | null;
  region?: string | null;
}

/**
 * Minimal Expo Location API slice needed for one-shot GPS capture and reverse geocoding.
 */
export interface ILocationSnapshotModule {
  getForegroundPermissionsAsync(): Promise<{ status: string }>;
  requestForegroundPermissionsAsync(): Promise<{ status: string }>;
  getCurrentPositionAsync(options?: Record<string, unknown>): Promise<{
    coords: { latitude: number; longitude: number; accuracy?: number | null };
  }>;
  getLastKnownPositionAsync(options?: Record<string, unknown>): Promise<{
    coords: { latitude: number; longitude: number; accuracy?: number | null };
  } | null>;
  reverseGeocodeAsync(coordinate: GeographicCoordinate): Promise<GeocodedAddressCandidate[]>;
  Accuracy: {
    Balanced: number;
  };
}

export interface ExpoLocationSnapshotGatewayDeps {
  locationModule?: ILocationSnapshotModule;
  timeoutMs?: number;
}

const PLUS_CODE_PATTERN = /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}/i;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Location operation timed out')), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function cleanPart(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function formatStreetLabel(candidate: GeocodedAddressCandidate): string | null {
  const street = cleanPart(candidate.street);
  const streetNumber = cleanPart(candidate.streetNumber);
  if (streetNumber && street) {
    return `${streetNumber} ${street}`;
  }
  return street;
}

function formatGeocodedCandidate(candidate: GeocodedAddressCandidate): GeocodedPlaceLabel | null {
  const rawName = cleanPart(candidate.name);
  const name = rawName && !PLUS_CODE_PATTERN.test(rawName) ? rawName : null;
  const streetLabel = formatStreetLabel(candidate);
  const district = cleanPart(candidate.district) ?? cleanPart(candidate.subregion);
  const city = cleanPart(candidate.city) ?? cleanPart(candidate.region);

  const title = name ?? streetLabel ?? district ?? city ?? undefined;
  const subtitleParts: string[] = [];

  for (const part of [district, city]) {
    if (part && part !== title && !subtitleParts.includes(part)) {
      subtitleParts.push(part);
    }
  }

  if (!title && subtitleParts.length === 0) {
    return null;
  }

  return {
    title,
    subtitle: subtitleParts.length > 0 ? subtitleParts.join(', ') : undefined,
  };
}

/**
 * Production {@link ILocationSnapshotGateway} wrapping `expo-location` with permission
 * negotiation, timeout protection, and last-known GPS fallback so indoor sends still succeed.
 */
export class ExpoLocationSnapshotGateway implements ILocationSnapshotGateway {
  private readonly locationModule: ILocationSnapshotModule;
  private readonly timeoutMs: number;

  constructor(deps: ExpoLocationSnapshotGatewayDeps = {}) {
    this.locationModule = deps.locationModule ?? (require('expo-location') as ILocationSnapshotModule);
    this.timeoutMs = deps.timeoutMs ?? 4500;
  }

  public async getCurrentPosition(): Promise<LocationSnapshotFix | null> {
    const currentPerm = await this.locationModule.getForegroundPermissionsAsync();
    let status = currentPerm.status;
    if (status !== 'granted') {
      const requested = await this.locationModule.requestForegroundPermissionsAsync();
      status = requested.status;
    }

    if (status !== 'granted') {
      return null;
    }

    try {
      const live = await withTimeout(
        this.locationModule.getCurrentPositionAsync({
          accuracy: this.locationModule.Accuracy.Balanced,
        }),
        this.timeoutMs
      );
      return {
        coordinate: {
          latitude: live.coords.latitude,
          longitude: live.coords.longitude,
        },
        accuracyMeters: live.coords.accuracy ?? null,
      };
    } catch {
      const fallback = await this.locationModule.getLastKnownPositionAsync({
        maxAge: 120000,
      });
      if (!fallback) {
        return null;
      }
      return {
        coordinate: {
          latitude: fallback.coords.latitude,
          longitude: fallback.coords.longitude,
        },
        accuracyMeters: fallback.coords.accuracy ?? null,
      };
    }
  }

  public async reverseGeocode(
    coordinate: GeographicCoordinate
  ): Promise<GeocodedPlaceLabel | null> {
    try {
      const results = await withTimeout(
        this.locationModule.reverseGeocodeAsync(coordinate),
        this.timeoutMs
      );
      const first = results[0];
      if (!first) {
        return null;
      }
      return formatGeocodedCandidate(first);
    } catch {
      return null;
    }
  }
}
