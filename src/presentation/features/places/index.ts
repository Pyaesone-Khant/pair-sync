import { EmptyPlacesView } from '@/presentation/features/places/EmptyPlacesView';
import { PlaceCardItem } from '@/presentation/features/places/PlaceCardItem';
import { PlaceIconHub } from '@/presentation/features/places/PlaceIconHub';
import { PlaceRadiusSelector } from '@/presentation/features/places/PlaceRadiusSelector';
import { PlacesViewProvider, usePlacesView } from '@/presentation/features/places/PlacesContext';

export {
  EmptyPlacesView,
  PlaceCardItem,
  PlaceIconHub,
  PlaceRadiusSelector,
  PlacesViewProvider,
  usePlacesView,
};

export * from '@/presentation/features/places/place-view-model';

export const PlacesView = {
  Provider: PlacesViewProvider,
  Card: PlaceCardItem,
  EmptyState: EmptyPlacesView,
  IconHub: PlaceIconHub,
  RadiusSelector: PlaceRadiusSelector,
};
