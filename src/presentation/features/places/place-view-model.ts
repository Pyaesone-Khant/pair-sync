import {
  PLACE_ICONS,
  PlaceCategory,
  PlaceCategoryIcon,
} from '@/constants/place-icons';
import { GeographicCoordinate, Place } from '@/domain/places/place';

/**
 * Presentation category identifier for Safe Place list badges.
 */
export type SafePlaceCategory = 'home' | 'work' | 'gym' | 'other';

/**
 * Flat UI projection of a geofenced Safe Place paired with live peer proximity state.
 */
export interface SafePlace {
  id: string;
  name: string;
  category: SafePlaceCategory;
  icon: string;
  radiusMeters: number;
  latitude: number;
  longitude: number;
  partnerPresent: boolean;
  lastEvent: string;
}

/**
 * Persisted Safe Place model storing a pre-constructed {@link Place} domain entity
 * so high-frequency peer telemetry ticks avoid reallocating domain objects.
 */
export interface StoredPlaceModel extends SafePlace {
  domainEntity: Place;
}

/**
 * Pre-indexed map of curated icon names to metadata for O(1) lookup.
 */
export const PLACE_ICON_MAP: ReadonlyMap<string, PlaceCategoryIcon> = new Map(
  PLACE_ICONS.map((icon) => [icon.name, icon])
);

const DEFAULT_CATEGORY_ICONS: Record<SafePlaceCategory, string> = {
  home: 'home',
  work: 'briefcase',
  gym: 'barbell',
  other: 'location',
};

const ICON_CATEGORY_TO_SAFE_CATEGORY: Record<string, SafePlaceCategory> = {
  Living: 'home',
  Work: 'work',
  Health: 'gym',
};

/**
 * Returns metadata for a curated Ionicon name in O(1) time, falling back gracefully
 * when an arbitrary icon identifier is stored.
 */
export function getPlaceIconMetadata(iconName: string): PlaceCategoryIcon {
  return (
    PLACE_ICON_MAP.get(iconName) ?? {
      name: iconName,
      label: iconName,
      category: 'Custom',
    }
  );
}

/**
 * Filters curated Safe Place icons by selected category tab.
 */
export function filterPlaceIcons(
  categoryFilter: PlaceCategory
): readonly PlaceCategoryIcon[] {
  if (categoryFilter === 'All') {
    return PLACE_ICONS;
  }
  return PLACE_ICONS.filter((item) => item.category === categoryFilter);
}

/**
 * Infers a Safe Place category badge from place name keywords when loaded from SQLite.
 */
export function inferPlaceCategory(placeName: string): SafePlaceCategory {
  const lower = placeName.toLowerCase();
  if (lower.includes('home')) return 'home';
  if (lower.includes('office') || lower.includes('work')) return 'work';
  if (lower.includes('gym') || lower.includes('fitness')) return 'gym';
  return 'other';
}

/**
 * Derives a Safe Place category badge from an Icon Hub category string.
 */
export function deriveCategoryFromIconCategory(iconCategory: string): SafePlaceCategory {
  return ICON_CATEGORY_TO_SAFE_CATEGORY[iconCategory] ?? 'other';
}

/**
 * Converts a {@link Place} domain entity into a cached presentation model containing its domain instance.
 */
export function toStoredPlaceModel(
  place: Place,
  lastEvent = 'Geofence active',
  explicitCategory?: SafePlaceCategory
): StoredPlaceModel {
  const category = explicitCategory ?? inferPlaceCategory(place.name);
  const icon = place.icon || DEFAULT_CATEGORY_ICONS[category];

  return {
    id: place.id,
    name: place.name,
    category,
    icon,
    radiusMeters: place.radiusMeters,
    latitude: place.coordinate.latitude,
    longitude: place.coordinate.longitude,
    partnerPresent: false,
    lastEvent,
    domainEntity: place,
  };
}

/**
 * Evaluates live peer geofence containment against pre-built {@link Place} domain instances.
 */
export function evaluatePlacesWithPeerCoordinate(
  models: readonly StoredPlaceModel[],
  peerCoordinate: GeographicCoordinate | null
): SafePlace[] {
  return models.map((model) => {
    const isPresent = peerCoordinate
      ? model.domainEntity.containsCoordinate(peerCoordinate)
      : false;

    return {
      id: model.id,
      name: model.name,
      category: model.category,
      icon: model.icon,
      radiusMeters: model.radiusMeters,
      latitude: model.latitude,
      longitude: model.longitude,
      partnerPresent: isPresent,
      lastEvent: isPresent ? 'Partner currently inside boundary' : model.lastEvent,
    };
  });
}
