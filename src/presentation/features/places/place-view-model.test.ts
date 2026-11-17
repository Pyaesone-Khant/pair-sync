import { describe, expect, it } from 'vitest';
import { PLACE_ICONS } from '@/constants/place-icons';
import { Place } from '@/domain/places/place';
import {
  deriveCategoryFromIconCategory,
  evaluatePlacesWithPeerCoordinate,
  filterPlaceIcons,
  getPlaceIconMetadata,
  inferPlaceCategory,
  toStoredPlaceModel,
} from '@/presentation/features/places/place-view-model';

describe('place-view-model', () => {
  it('resolves curated icon metadata in O(1) lookup with graceful custom fallback', () => {
    expect(getPlaceIconMetadata('briefcase')).toEqual({
      name: 'briefcase',
      label: 'Office / HQ',
      category: 'Work',
    });

    expect(getPlaceIconMetadata('custom-planet')).toEqual({
      name: 'custom-planet',
      label: 'custom-planet',
      category: 'Custom',
    });
  });

  it('filters curated icons by category and exposes full list on All', () => {
    expect(filterPlaceIcons('All')).toBe(PLACE_ICONS);
    const workIcons = filterPlaceIcons('Work');
    expect(workIcons.length).toBeGreaterThan(0);
    expect(workIcons.every((item) => item.category === 'Work')).toBe(true);
  });

  it('infers SafePlaceCategory from place titles and icon categories', () => {
    expect(inferPlaceCategory('Our Home')).toBe('home');
    expect(inferPlaceCategory('Downtown Office')).toBe('work');
    expect(inferPlaceCategory('Morning Fitness Studio')).toBe('gym');
    expect(inferPlaceCategory('Coffee Roastery')).toBe('other');

    expect(deriveCategoryFromIconCategory('Living')).toBe('home');
    expect(deriveCategoryFromIconCategory('Work')).toBe('work');
    expect(deriveCategoryFromIconCategory('Health')).toBe('gym');
    expect(deriveCategoryFromIconCategory('Dining')).toBe('other');
  });

  it('pre-builds Place domain entities and evaluates peer geofence containment accurately', () => {
    const home = new Place({
      id: 'place-home',
      name: 'Home',
      coordinate: { latitude: 16.8052, longitude: 96.1561 },
      radiusMeters: 150,
      icon: 'home',
    });
    const office = new Place({
      id: 'place-office',
      name: 'Downtown Office',
      coordinate: { latitude: 16.85, longitude: 96.2 },
      radiusMeters: 100,
    });

    const models = [
      toStoredPlaceModel(home, 'Geofence active'),
      toStoredPlaceModel(office, 'Added just now', 'work'),
    ];

    expect(models[0]?.domainEntity).toBe(home);
    expect(models[1]?.category).toBe('work');

    const withNoPeer = evaluatePlacesWithPeerCoordinate(models, null);
    expect(withNoPeer[0]?.partnerPresent).toBe(false);
    expect(withNoPeer[0]?.lastEvent).toBe('Geofence active');

    // Coordinate right inside Home (16.8052, 96.1561), far from Office
    const withPeerAtHome = evaluatePlacesWithPeerCoordinate(models, {
      latitude: 16.8053,
      longitude: 96.1562,
    });
    expect(withPeerAtHome[0]?.partnerPresent).toBe(true);
    expect(withPeerAtHome[0]?.lastEvent).toBe('Partner currently inside boundary');
    expect(withPeerAtHome[1]?.partnerPresent).toBe(false);
    expect(withPeerAtHome[1]?.lastEvent).toBe('Added just now');
  });
});
