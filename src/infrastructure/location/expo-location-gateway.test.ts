import { describe, expect, it, vi } from 'vitest';
import {
  ExpoLocationSnapshotGateway,
  type ILocationSnapshotModule,
} from './expo-location-gateway';

function createMockLocationModule(
  overrides?: Partial<ILocationSnapshotModule>
): ILocationSnapshotModule {
  return {
    getForegroundPermissionsAsync: vi.fn().mockResolvedValue({ status: 'granted' }),
    requestForegroundPermissionsAsync: vi.fn().mockResolvedValue({ status: 'granted' }),
    getCurrentPositionAsync: vi.fn().mockResolvedValue({
      coords: { latitude: 16.8052, longitude: 96.1561, accuracy: 14.2 },
    }),
    getLastKnownPositionAsync: vi.fn().mockResolvedValue(null),
    reverseGeocodeAsync: vi.fn().mockResolvedValue([
      {
        name: 'Shwedagon Pagoda',
        streetNumber: null,
        street: 'Ar Zarni Road',
        district: 'Bahan',
        subregion: 'West Yangon',
        city: 'Yangon',
        region: 'Yangon Region',
      },
    ]),
    Accuracy: { Balanced: 3 },
    ...overrides,
  };
}

describe('ExpoLocationSnapshotGateway', () => {
  it('reads current GPS coordinates and accuracy when foreground permission is granted', async () => {
    const mod = createMockLocationModule();
    const gateway = new ExpoLocationSnapshotGateway({ locationModule: mod });

    const fix = await gateway.getCurrentPosition();

    expect(fix).toEqual({
      coordinate: { latitude: 16.8052, longitude: 96.1561 },
      accuracyMeters: 14.2,
    });
  });

  it('falls back to last known GPS fix when live getCurrentPositionAsync fails', async () => {
    const mod = createMockLocationModule({
      getCurrentPositionAsync: vi.fn().mockRejectedValue(new Error('timeout')),
      getLastKnownPositionAsync: vi.fn().mockResolvedValue({
        coords: { latitude: 16.81, longitude: 96.16, accuracy: 25 },
      }),
    });
    const gateway = new ExpoLocationSnapshotGateway({ locationModule: mod });

    const fix = await gateway.getCurrentPosition();

    expect(fix).toEqual({
      coordinate: { latitude: 16.81, longitude: 96.16 },
      accuracyMeters: 25,
    });
  });

  it('returns null when foreground location permission is denied', async () => {
    const mod = createMockLocationModule({
      getForegroundPermissionsAsync: vi.fn().mockResolvedValue({ status: 'denied' }),
      requestForegroundPermissionsAsync: vi.fn().mockResolvedValue({ status: 'denied' }),
    });
    const gateway = new ExpoLocationSnapshotGateway({ locationModule: mod });

    const fix = await gateway.getCurrentPosition();
    expect(fix).toBeNull();
  });

  it('formats reverse-geocoded place title and area subtitle while skipping Plus Codes when street exists', async () => {
    const mod = createMockLocationModule({
      reverseGeocodeAsync: vi.fn().mockResolvedValue([
        {
          name: 'R544+2XF',
          streetNumber: '124',
          street: 'Pyay Road',
          district: 'Kamayut',
          subregion: 'Kamayut',
          city: 'Yangon',
          region: 'Yangon Region',
        },
      ]),
    });
    const gateway = new ExpoLocationSnapshotGateway({ locationModule: mod });

    const label = await gateway.reverseGeocode({ latitude: 16.82, longitude: 96.13 });

    expect(label).toEqual({
      title: '124 Pyay Road',
      subtitle: 'Kamayut, Yangon',
    });
  });
});
