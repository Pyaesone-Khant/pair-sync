import React, { act } from 'react';
import { Alert } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComponent } from '@/test-utils/react-test-helpers';
import { Place } from '@/domain/places/place';
import { useLocationStore } from '@/presentation/stores/location-store';
import { usePinpointStore } from '@/presentation/stores/pinpoint-store';

const mockRefs = vi.hoisted(() => ({
  getAllPlaces: vi.fn(),
  savePlace: vi.fn(),
  deletePlace: vi.fn(),
  openPinpoint: vi.fn(),
}));

vi.mock('react-native-maps', () => ({
  default: () => null,
  Circle: () => null,
  Marker: () => null,
}));

vi.mock('@/infrastructure/database/database-client', () => ({
  getDatabaseClient: () => ({
    getRepositories: () => ({
      placeRepo: {
        getAllPlaces: mockRefs.getAllPlaces,
        savePlace: mockRefs.savePlace,
        deletePlace: mockRefs.deletePlace,
      },
    }),
  }),
}));

import {
  EmptyPlacesView,
  PlaceCardItem,
  PlacesViewProvider,
  usePlacesView,
} from '@/presentation/features/places';

describe('PlacesViewProvider, PlaceCardItem, and EmptyPlacesView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefs.savePlace.mockResolvedValue(undefined);
    mockRefs.deletePlace.mockResolvedValue(undefined);
    mockRefs.getAllPlaces.mockResolvedValue([
      new Place({
        id: 'p-1',
        name: 'Home Base',
        coordinate: { latitude: 16.8052, longitude: 96.1561 },
        radiusMeters: 150,
        icon: 'home',
      }),
    ]);

    act(() => {
      useLocationStore.getState().reset();
      usePinpointStore.setState({ openPinpoint: mockRefs.openPinpoint });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hydrates SQLite places, evaluates peer presence, saves edits, and deletes via Alert confirmation', async () => {
    const captured: { current: ReturnType<typeof usePlacesView> | null } = { current: null };

    function Probe() {
      captured.current = usePlacesView();
      return null;
    }

    const view = renderComponent(
      <PlacesViewProvider>
        <Probe />
      </PlacesViewProvider>
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockRefs.getAllPlaces).toHaveBeenCalledTimes(1);
    expect(captured.current?.state.displayPlaces).toHaveLength(1);
    expect(captured.current?.state.displayPlaces[0]?.partnerPresent).toBe(false);

    act(() => {
      useLocationStore.getState().updatePeerTelemetry({
        coordinate: { latitude: 16.8053, longitude: 96.1562 },
      });
      useLocationStore.getState().updateMyTelemetry({
        coordinate: { latitude: 16.88, longitude: 96.22 },
      });
    });

    expect(captured.current?.state.displayPlaces[0]?.partnerPresent).toBe(true);

    // Open create modal lazily inherits latest myTelemetry coordinate
    act(() => {
      captured.current?.actions.openCreateModal();
    });
    expect(captured.current?.state.modalVisible).toBe(true);
    expect(captured.current?.state.editorMode).toBe('create');
    expect(captured.current?.state.targetCoord).toEqual({ latitude: 16.88, longitude: 96.22 });

    act(() => {
      captured.current?.actions.setNameInput('Coffee Hub');
      captured.current?.actions.selectIcon({ name: 'cafe', label: 'Cafe', category: 'Dining' });
      captured.current?.actions.setRadiusInput(250);
    });

    await act(async () => {
      await captured.current?.actions.savePlace();
    });

    expect(mockRefs.savePlace).toHaveBeenCalledTimes(1);
    expect(captured.current?.state.modalVisible).toBe(false);
    expect(captured.current?.state.displayPlaces).toHaveLength(2);
    expect(captured.current?.state.displayPlaces[1]?.name).toBe('Coffee Hub');

    // Delete with confirmation callback execution
    const alertSpy = vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      const deleteBtn = buttons?.find((b) => b.style === 'destructive');
      deleteBtn?.onPress?.();
    });

    await act(async () => {
      captured.current?.actions.deletePlace('p-1', 'Home Base');
      await Promise.resolve();
    });

    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(mockRefs.deletePlace).toHaveBeenCalledWith('p-1');
    expect(captured.current?.state.displayPlaces).toHaveLength(1);

    view.unmount();
  });

  it('renders PlaceCardItem edit/delete actions and EmptyPlacesView CTA', () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const onAddPlace = vi.fn();

    const samplePlace = {
      id: 'p-1',
      name: 'Office HQ',
      category: 'work' as const,
      icon: 'briefcase',
      radiusMeters: 200,
      latitude: 16.81,
      longitude: 96.16,
      partnerPresent: true,
      lastEvent: 'Partner currently inside boundary',
    };

    const cardView = renderComponent(
      <PlaceCardItem place={samplePlace} onEdit={onEdit} onDelete={onDelete} />
    );

    expect(cardView.textContent()).toContain('Office HQ');
    expect(cardView.textContent()).toContain('200m perimeter');
    expect(cardView.textContent()).toContain('Partner Inside');

    cardView.press(cardView.findByLabel('Edit Office HQ'));
    expect(onEdit).toHaveBeenCalledWith(samplePlace);

    cardView.press(cardView.findByLabel('Delete Office HQ'));
    expect(onDelete).toHaveBeenCalledWith('p-1', 'Office HQ');
    cardView.unmount();

    const emptyView = renderComponent(<EmptyPlacesView onAddPlace={onAddPlace} />);
    expect(emptyView.textContent()).toContain('No Safe Places Configured');
    emptyView.press(emptyView.findByTestId('places-empty-add-cta'));
    expect(onAddPlace).toHaveBeenCalledTimes(1);
    emptyView.unmount();
  });
});
