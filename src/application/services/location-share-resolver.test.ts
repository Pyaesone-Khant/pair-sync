import { describe, expect, it, vi } from 'vitest';
import { Place } from '@/domain/places/place';
import {
  resolveCurrentLocationShare,
  type ILocationSnapshotGateway,
} from './location-share-resolver';

function createSafePlace(overrides?: Partial<{ id: string; name: string; icon: string }>): Place {
  return new Place({
    id: overrides?.id ?? 'place-home',
    name: overrides?.name ?? 'Home',
    coordinate: { latitude: 16.8052, longitude: 96.1561 },
    radiusMeters: 200,
    icon: overrides?.icon ?? 'home',
  });
}

describe('resolveCurrentLocationShare', () => {
  it('prioritizes a matching Safe Place title and enriches subtitle from reverse geocode', async () => {
    const gateway: ILocationSnapshotGateway = {
      getCurrentPosition: vi.fn().mockResolvedValue({
        coordinate: { latitude: 16.8053, longitude: 96.1562 },
        accuracyMeters: 11.6,
      }),
      reverseGeocode: vi.fn().mockResolvedValue({
        title: 'Pyay Road',
        subtitle: 'Kamayut, Yangon',
      }),
    };

    const result = await resolveCurrentLocationShare({
      placeRepository: { getAllPlaces: vi.fn().mockResolvedValue([createSafePlace()]) },
      gateway,
      now: () => 1710000005000,
    });

    expect(result).toEqual({
      latitude: 16.8053,
      longitude: 96.1562,
      title: 'Home',
      subtitle: 'Pyay Road, Kamayut, Yangon · ±12m',
      placeId: 'place-home',
      placeIcon: 'home',
      accuracyMeters: 11.6,
      capturedAt: 1710000005000,
    });
  });

  it('uses reverse-geocoded street/area title when outside all Safe Places', async () => {
    const farPlace = new Place({
      id: 'place-office',
      name: 'Office',
      coordinate: { latitude: 17.0, longitude: 96.5 },
      radiusMeters: 150,
      icon: 'briefcase',
    });

    const gateway: ILocationSnapshotGateway = {
      getCurrentPosition: vi.fn().mockResolvedValue({
        coordinate: { latitude: 16.78, longitude: 96.14 },
        accuracyMeters: 8,
      }),
      reverseGeocode: vi.fn().mockResolvedValue({
        title: 'Junction City',
        subtitle: 'Pabedan, Yangon',
      }),
    };

    const result = await resolveCurrentLocationShare({
      placeRepository: { getAllPlaces: vi.fn().mockResolvedValue([farPlace]) },
      gateway,
      now: () => 1710000006000,
    });

    expect(result).toEqual({
      latitude: 16.78,
      longitude: 96.14,
      title: 'Junction City',
      subtitle: 'Pabedan, Yangon · ±8m',
      accuracyMeters: 8,
      capturedAt: 1710000006000,
    });
  });

  it('falls back gracefully to cached telemetry and coordinate text when GPS or geocoding fails offline', async () => {
    const gateway: ILocationSnapshotGateway = {
      getCurrentPosition: vi.fn().mockRejectedValue(new Error('GPS timeout')),
      reverseGeocode: vi.fn().mockRejectedValue(new Error('Offline')),
    };

    const result = await resolveCurrentLocationShare({
      cachedCoordinate: { latitude: 16.8052, longitude: 96.1561 },
      placeRepository: { getAllPlaces: vi.fn().mockResolvedValue([]) },
      gateway,
      now: () => 1710000007000,
    });

    expect(result).toEqual({
      latitude: 16.8052,
      longitude: 96.1561,
      title: 'Current Location',
      subtitle: '16.8052°, 96.1561°',
      capturedAt: 1710000007000,
    });
  });

  it('returns null when neither live GPS nor cached coordinates exist', async () => {
    const gateway: ILocationSnapshotGateway = {
      getCurrentPosition: vi.fn().mockResolvedValue(null),
      reverseGeocode: vi.fn(),
    };

    const result = await resolveCurrentLocationShare({
      cachedCoordinate: null,
      placeRepository: { getAllPlaces: vi.fn().mockResolvedValue([]) },
      gateway,
    });

    expect(result).toBeNull();
    expect(gateway.reverseGeocode).not.toHaveBeenCalled();
  });
});
