import { EmptyPlacesView } from '@/presentation/features/places/EmptyPlacesView';
import { PlaceCardItem } from '@/presentation/features/places/PlaceCardItem';
import { PlacesViewProvider, usePlacesView } from '@/presentation/features/places/PlacesContext';

export {
  EmptyPlacesView,
  PlaceCardItem,
  PlacesViewProvider,
  usePlacesView,
};

export * from '@/presentation/features/places/place-view-model';

export const PlacesView = {
  Provider: PlacesViewProvider,
  Card: PlaceCardItem,
  EmptyState: EmptyPlacesView,
};
