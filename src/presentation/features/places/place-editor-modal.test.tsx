import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComponent } from '@/test-utils/react-test-helpers';
import { PLACE_ICONS } from '@/constants/place-icons';
import type { PlacesContextValue } from '@/presentation/features/places/PlacesContext';

const mockRefs = vi.hoisted(() => ({
  openCreateModal: vi.fn(),
  openEditModal: vi.fn(),
  closeModal: vi.fn(),
  setNameInput: vi.fn(),
  selectIcon: vi.fn(),
  setSelectedCategoryFilter: vi.fn(),
  setRadiusInput: vi.fn(),
  useCurrentLocation: vi.fn(),
  openPinpointMap: vi.fn(),
  savePlace: vi.fn(),
  deletePlace: vi.fn(),
  placesView: null as PlacesContextValue | null,
}));

vi.mock('react-native-maps', () => {
  const React = require('react');
  const MapView = ({ children, ...props }: { children?: React.ReactNode }) =>
    React.createElement('MapView', props, children);
  const Circle = (props: Record<string, unknown>) => React.createElement('MapCircle', props);
  const Marker = (props: Record<string, unknown>) => React.createElement('MapMarker', props);
  return { default: MapView, Circle, Marker };
});

vi.mock('@/presentation/features/places/PlacesContext', () => ({
  usePlacesView: () => mockRefs.placesView,
  PlacesViewProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import { PlacesView } from '@/presentation/features/places';

function buildPlacesState(
  overrides?: Partial<PlacesContextValue['state']>
): PlacesContextValue {
  return {
    state: {
      displayPlaces: [],
      modalVisible: false,
      editorMode: 'create',
      editingPlaceId: null,
      nameInput: '',
      categoryInput: 'home',
      selectedIcon: 'home',
      selectedCategoryFilter: 'All',
      radiusInput: 100,
      targetCoord: { latitude: 16.8052, longitude: 96.1561 },
      filteredIcons: PLACE_ICONS.slice(0, 4),
      currentIconMetadata: { name: 'home', label: 'Home', category: 'Living' },
      ...overrides,
    },
    actions: {
      openCreateModal: mockRefs.openCreateModal,
      openEditModal: mockRefs.openEditModal,
      closeModal: mockRefs.closeModal,
      setNameInput: mockRefs.setNameInput,
      selectIcon: mockRefs.selectIcon,
      setSelectedCategoryFilter: mockRefs.setSelectedCategoryFilter,
      setRadiusInput: mockRefs.setRadiusInput,
      useCurrentLocation: mockRefs.useCurrentLocation,
      openPinpointMap: mockRefs.openPinpointMap,
      savePlace: mockRefs.savePlace,
      deletePlace: mockRefs.deletePlace,
    },
  };
}

describe('PlaceEditorModal & PlacesDirectory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefs.placesView = buildPlacesState();
  });

  it('renders PlacesDirectory CTA docked outside FlatList only when places exist (no stickyHeaderIndices)', () => {
    const emptyView = renderComponent(<PlacesView.Directory />);
    expect(emptyView.textContent()).toContain('Safe Places');
    expect(emptyView.textContent()).toContain('No Safe Places Configured');
    expect(emptyView.findByTestId('places-header-add-cta')).toBeNull();

    const emptyListNode = emptyView.findAllByTag('rn-flat-list')[0];
    expect(emptyListNode?.attributes['data-sticky-indices']).toBeUndefined();

    emptyView.press(emptyView.findByTestId('places-empty-add-cta'));
    expect(mockRefs.openCreateModal).toHaveBeenCalledTimes(1);

    // Transitioning from empty -> populated on the same mounted FlatList instance must keep
    // both the docked CTA and added place visible without dynamic stickyHeaderIndices.
    mockRefs.openCreateModal.mockClear();
    mockRefs.placesView = buildPlacesState({
      displayPlaces: [
        {
          id: 'p-1',
          name: 'Home Base',
          category: 'home',
          icon: 'home',
          radiusMeters: 150,
          latitude: 16.8052,
          longitude: 96.1561,
          partnerPresent: false,
          lastEvent: 'Geofence active',
        },
      ],
    });

    emptyView.rerender(<PlacesView.Directory />);
    const populatedListNode = emptyView.findAllByTag('rn-flat-list')[0];
    expect(populatedListNode?.attributes['data-sticky-indices']).toBeUndefined();

    const headerCta = emptyView.findByTestId('places-header-add-cta');
    expect(headerCta !== null).toBe(true);
    expect(emptyView.findByLabel('Add Safe Place')).toBe(headerCta);
    expect(populatedListNode?.textContent).toContain('Home Base');
    expect(populatedListNode?.textContent).not.toContain('Add Safe Place');

    emptyView.press(headerCta);
    expect(mockRefs.openCreateModal).toHaveBeenCalledTimes(1);
    emptyView.unmount();
  });

  it('renders Create and Edit modal variants and dispatches map/GPS/save controls', () => {
    mockRefs.placesView = buildPlacesState({
      modalVisible: true,
      editorMode: 'create',
      radiusInput: 150,
    });

    const createView = renderComponent(<PlacesView.EditorModal />);
    expect(createView.textContent()).toContain('New Safe Place');
    expect(createView.textContent()).toContain('150m Perimeter');

    createView.press(createView.findByLabel('Tap to expand fullscreen map'));
    expect(mockRefs.openPinpointMap).toHaveBeenCalledTimes(1);

    createView.press(createView.findByLabel('Use Current Location'));
    expect(mockRefs.useCurrentLocation).toHaveBeenCalledTimes(1);

    createView.press(createView.findByLabel('Open Full Screen Precision Map'));
    expect(mockRefs.openPinpointMap).toHaveBeenCalledTimes(2);

    createView.press(createView.findByTestId('place-editor-save-btn'));
    expect(mockRefs.savePlace).toHaveBeenCalledTimes(1);

    createView.press(createView.findByTestId('place-editor-cancel-btn'));
    expect(mockRefs.closeModal).toHaveBeenCalledTimes(1);
    createView.unmount();

    mockRefs.placesView = buildPlacesState({
      modalVisible: true,
      editorMode: 'edit',
      editingPlaceId: 'p-1',
      nameInput: 'Studio',
    });

    const editView = renderComponent(<PlacesView.EditorModal />);
    expect(editView.textContent()).toContain('Edit Safe Place');
    editView.unmount();
  });
});
