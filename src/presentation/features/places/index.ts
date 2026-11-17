import { EmptyPlacesView } from '@/presentation/features/places/EmptyPlacesView';
import { PlaceCardItem } from '@/presentation/features/places/PlaceCardItem';
import {
  CreateSafePlaceModal,
  EditSafePlaceModal,
  PlaceEditorModal,
} from '@/presentation/features/places/PlaceEditorModal';
import { PlaceIconHub } from '@/presentation/features/places/PlaceIconHub';
import { PlaceRadiusSelector } from '@/presentation/features/places/PlaceRadiusSelector';
import { PlacesViewProvider, usePlacesView } from '@/presentation/features/places/PlacesContext';
import { PlacesDirectory } from '@/presentation/features/places/PlacesDirectory';

export {
  CreateSafePlaceModal,
  EditSafePlaceModal,
  EmptyPlacesView,
  PlaceCardItem,
  PlaceEditorModal,
  PlaceIconHub,
  PlaceRadiusSelector,
  PlacesDirectory,
  PlacesViewProvider,
  usePlacesView,
};

export * from '@/presentation/features/places/place-view-model';

export const PlacesView = {
  Provider: PlacesViewProvider,
  Directory: PlacesDirectory,
  Card: PlaceCardItem,
  EmptyState: EmptyPlacesView,
  IconHub: PlaceIconHub,
  RadiusSelector: PlaceRadiusSelector,
  EditorModal: PlaceEditorModal,
  CreateModal: CreateSafePlaceModal,
  EditModal: EditSafePlaceModal,
};
