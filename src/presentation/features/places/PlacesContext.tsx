import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Alert } from 'react-native';
import { PlaceCategory, PlaceCategoryIcon } from '@/constants/place-icons';
import { GeographicCoordinate, Place } from '@/domain/places/place';
import { getDatabaseClient } from '@/infrastructure/database/database-client';
import { useLocationStore } from '@/presentation/stores/location-store';
import { usePinpointStore } from '@/presentation/stores/pinpoint-store';
import {
  deriveCategoryFromIconCategory,
  evaluatePlacesWithPeerCoordinate,
  filterPlaceIcons,
  getPlaceIconMetadata,
  SafePlace,
  SafePlaceCategory,
  StoredPlaceModel,
  toStoredPlaceModel,
} from '@/presentation/features/places/place-view-model';

const DEFAULT_PLACE_COORD: GeographicCoordinate = {
  latitude: 16.8052,
  longitude: 96.1561,
};

/**
 * Explicit mode discriminant distinguishing Create vs Edit modal variants.
 */
export type PlaceEditorMode = 'create' | 'edit';

/**
 * Read-only reactive state exposed by {@link PlacesViewProvider}.
 */
export interface PlacesViewState {
  displayPlaces: SafePlace[];
  modalVisible: boolean;
  editorMode: PlaceEditorMode;
  editingPlaceId: string | null;
  nameInput: string;
  categoryInput: SafePlaceCategory;
  selectedIcon: string;
  selectedCategoryFilter: PlaceCategory;
  radiusInput: number;
  targetCoord: GeographicCoordinate;
  filteredIcons: readonly PlaceCategoryIcon[];
  currentIconMetadata: PlaceCategoryIcon;
}

/**
 * Action callbacks exposed by {@link PlacesViewProvider}.
 */
export interface PlacesViewActions {
  openCreateModal: () => void;
  openEditModal: (place: SafePlace) => void;
  closeModal: () => void;
  setNameInput: (name: string) => void;
  selectIcon: (iconItem: PlaceCategoryIcon) => void;
  setSelectedCategoryFilter: (category: PlaceCategory) => void;
  setRadiusInput: (radius: number) => void;
  useCurrentLocation: () => void;
  openPinpointMap: () => void;
  savePlace: () => Promise<void>;
  deletePlace: (id: string, name: string) => void;
}

/**
 * Context contract consumed by Safe Places compound UI components.
 */
export interface PlacesContextValue {
  state: PlacesViewState;
  actions: PlacesViewActions;
}

const PlacesContext = createContext<PlacesContextValue | null>(null);

/**
 * Coordinates SQLite Safe Places persistence, pre-cached {@link Place} domain instances
 * for live peer containment checks, Pinpoint map handoff, and editor form state.
 */
export function PlacesViewProvider({ children }: { children: React.ReactNode }) {
  const peerCoordinate = useLocationStore((state) => state.peerTelemetry.coordinate);
  const openPinpoint = usePinpointStore((state) => state.openPinpoint);

  const placeRepo = useMemo(() => getDatabaseClient().getRepositories().placeRepo, []);
  const [placeModels, setPlaceModels] = useState<StoredPlaceModel[]>([]);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingPlaceId, setEditingPlaceId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<SafePlaceCategory>('home');
  const [selectedIcon, setSelectedIcon] = useState<string>('home');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<PlaceCategory>('All');
  const [radiusInput, setRadiusInput] = useState(100);
  const [targetCoord, setTargetCoord] = useState<GeographicCoordinate>(DEFAULT_PLACE_COORD);

  // Hydrate places from SQLite once on mount and pre-build domain entities.
  useEffect(() => {
    let mounted = true;
    async function loadPlaces(): Promise<void> {
      try {
        const stored = await placeRepo.getAllPlaces();
        if (!mounted) return;
        setPlaceModels(stored.map((place) => toStoredPlaceModel(place, 'Geofence active')));
      } catch (err) {
        console.warn('[PlacesScreen] Failed to load places from SQLite:', err);
      }
    }

    loadPlaces();
    return () => {
      mounted = false;
    };
  }, [placeRepo]);

  // Evaluate peer presence using pre-constructed Place entities.
  const displayPlaces = useMemo(
    () => evaluatePlacesWithPeerCoordinate(placeModels, peerCoordinate),
    [placeModels, peerCoordinate]
  );

  const filteredIcons = useMemo(
    () => filterPlaceIcons(selectedCategoryFilter),
    [selectedCategoryFilter]
  );

  const currentIconMetadata = useMemo(
    () => getPlaceIconMetadata(selectedIcon),
    [selectedIcon]
  );

  const openCreateModal = useCallback(() => {
    const myCoord = useLocationStore.getState().myTelemetry.coordinate;
    setEditingPlaceId(null);
    setNameInput('');
    setCategoryInput('home');
    setSelectedIcon('home');
    setSelectedCategoryFilter('All');
    setRadiusInput(100);
    setTargetCoord(myCoord ?? DEFAULT_PLACE_COORD);
    setModalVisible(true);
  }, []);

  const openEditModal = useCallback((place: SafePlace) => {
    setEditingPlaceId(place.id);
    setNameInput(place.name);
    setCategoryInput(place.category);
    setSelectedIcon(place.icon || 'location');
    setSelectedCategoryFilter('All');
    setRadiusInput(place.radiusMeters);
    setTargetCoord({ latitude: place.latitude, longitude: place.longitude });
    setModalVisible(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalVisible(false);
  }, []);

  const selectIcon = useCallback((iconItem: PlaceCategoryIcon) => {
    setSelectedIcon(iconItem.name);
    setCategoryInput(deriveCategoryFromIconCategory(iconItem.category));
  }, []);

  const useCurrentLocation = useCallback(() => {
    const myCoord = useLocationStore.getState().myTelemetry.coordinate;
    if (myCoord) {
      setTargetCoord(myCoord);
    } else {
      Alert.alert('Location Pending', 'GPS coordinate is not yet acquired.');
    }
  }, []);

  const openPinpointMap = useCallback(() => {
    setModalVisible(false);
    openPinpoint({
      coordinate: targetCoord,
      radiusMeters: radiusInput,
      placeName: nameInput.trim() || undefined,
      icon: selectedIcon,
      onConfirm: (newCoord, newRadius) => {
        setTargetCoord(newCoord);
        setRadiusInput(newRadius);
        setModalVisible(true);
      },
      onCancel: () => {
        setModalVisible(true);
      },
    });
  }, [openPinpoint, targetCoord, radiusInput, nameInput, selectedIcon]);

  const savePlace = useCallback(async (): Promise<void> => {
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      Alert.alert('Validation Error', 'Please enter a name for the place.');
      return;
    }

    const placeId = editingPlaceId ?? Date.now().toString();
    const domainEntity = new Place({
      id: placeId,
      name: trimmedName,
      coordinate: { latitude: targetCoord.latitude, longitude: targetCoord.longitude },
      radiusMeters: radiusInput,
      icon: selectedIcon,
    });

    try {
      await placeRepo.savePlace(domainEntity);
    } catch (err) {
      console.warn('[PlacesScreen] Failed to persist place to SQLite:', err);
    }

    if (editingPlaceId) {
      setPlaceModels((prev) =>
        prev.map((model) =>
          model.id === editingPlaceId
            ? toStoredPlaceModel(domainEntity, model.lastEvent, categoryInput)
            : model
        )
      );
    } else {
      setPlaceModels((prev) => [
        ...prev,
        toStoredPlaceModel(domainEntity, 'Added just now', categoryInput),
      ]);
    }

    setModalVisible(false);
  }, [nameInput, editingPlaceId, targetCoord, radiusInput, selectedIcon, placeRepo, categoryInput]);

  const deletePlace = useCallback(
    (id: string, name: string) => {
      Alert.alert(
        'Delete Safe Place',
        `Are you sure you want to remove "${name}"? Hardware geofence boundary alerts for this perimeter will be unregistered.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                await placeRepo.deletePlace(id);
              } catch (err) {
                console.warn('[PlacesScreen] Failed to delete place from SQLite:', err);
              }
              setPlaceModels((prev) => prev.filter((p) => p.id !== id));
            },
          },
        ]
      );
    },
    [placeRepo]
  );

  const editorMode: PlaceEditorMode = editingPlaceId ? 'edit' : 'create';

  const value = useMemo<PlacesContextValue>(
    () => ({
      state: {
        displayPlaces,
        modalVisible,
        editorMode,
        editingPlaceId,
        nameInput,
        categoryInput,
        selectedIcon,
        selectedCategoryFilter,
        radiusInput,
        targetCoord,
        filteredIcons,
        currentIconMetadata,
      },
      actions: {
        openCreateModal,
        openEditModal,
        closeModal,
        setNameInput,
        selectIcon,
        setSelectedCategoryFilter,
        setRadiusInput,
        useCurrentLocation,
        openPinpointMap,
        savePlace,
        deletePlace,
      },
    }),
    [
      displayPlaces,
      modalVisible,
      editorMode,
      editingPlaceId,
      nameInput,
      categoryInput,
      selectedIcon,
      selectedCategoryFilter,
      radiusInput,
      targetCoord,
      filteredIcons,
      currentIconMetadata,
      openCreateModal,
      openEditModal,
      closeModal,
      selectIcon,
      useCurrentLocation,
      openPinpointMap,
      savePlace,
      deletePlace,
    ]
  );

  return <PlacesContext value={value}>{children}</PlacesContext>;
}

/**
 * Reads Safe Places state and actions from the nearest {@link PlacesViewProvider}.
 */
export function usePlacesView(): PlacesContextValue {
  const context = use(PlacesContext);
  if (!context) {
    throw new Error('usePlacesView must be used within a PlacesView.Provider');
  }
  return context;
}
