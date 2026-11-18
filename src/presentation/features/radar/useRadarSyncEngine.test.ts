import type MapView from 'react-native-maps';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@/test-utils/react-test-helpers';
import { Pair } from '@/domain/pairing/pair';
import { Place } from '@/domain/places/place';
import { usePairStore } from '@/presentation/stores/pair-store';
import { useLocationStore } from '@/presentation/stores/location-store';

type LocationHandler = (payload: {
  latitude: number;
  longitude: number;
  batteryPercent?: number;
  isCharging?: boolean;
  motionActivity?: string;
}) => void;

type GazeHandler = (isViewing: boolean) => void;

const mockState = vi.hoisted(() => ({
  focusCleanup: null as (() => void) | null,
  locationHandler: null as LocationHandler | null,
  gazeHandler: null as GazeHandler | null,
  unsubscribeLocation: vi.fn(),
  unsubscribeGaze: vi.fn(),
  engineStart: vi.fn(),
  engineStop: vi.fn(),
  joinPairRoom: vi.fn(),
  sendPeerGaze: vi.fn().mockResolvedValue(undefined),
  broadcastLocation: vi.fn().mockResolvedValue(undefined),
  getAllPlaces: vi.fn(),
  onTelemetryUpdated: null as
    | ((t: {
        coordinate: { latitude: number; longitude: number };
        batteryPercent?: number | null;
        isCharging?: boolean;
        motionActivity?: string;
      }) => void)
    | null,
}));

vi.mock('expo-router', () => ({
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require('react');
    React.useEffect(() => {
      const cleanup = cb();
      if (typeof cleanup === 'function') {
        mockState.focusCleanup = cleanup;
      }
      return cleanup;
    }, [cb]);
  },
}));

vi.mock('@/infrastructure/network/supabase-signaling-channel', () => ({
  getSignalingChannel: () => ({
    joinPairRoom: mockState.joinPairRoom,
    sendPeerGaze: mockState.sendPeerGaze,
    broadcastLocation: mockState.broadcastLocation,
    onLocationReceived: (handler: LocationHandler) => {
      mockState.locationHandler = handler;
      return mockState.unsubscribeLocation;
    },
    onPeerGazeReceived: (handler: GazeHandler) => {
      mockState.gazeHandler = handler;
      return mockState.unsubscribeGaze;
    },
  }),
}));

vi.mock('@/infrastructure/database/database-client', () => ({
  getDatabaseClient: () => ({
    getRepositories: () => ({
      placeRepo: {
        getAllPlaces: mockState.getAllPlaces,
      },
    }),
  }),
}));

vi.mock('@/infrastructure/location/hardware-location-engine', () => ({
  HardwareLocationEngine: class MockHardwareLocationEngine {
    constructor(opts: {
      onTelemetryUpdated: (t: {
        coordinate: { latitude: number; longitude: number };
        batteryPercent?: number | null;
        isCharging?: boolean;
        motionActivity?: string;
      }) => void;
    }) {
      mockState.onTelemetryUpdated = opts.onTelemetryUpdated;
    }
    start = mockState.engineStart;
    stop = mockState.engineStop;
  },
}));

import { useRadarSyncEngine } from '@/presentation/features/radar/useRadarSyncEngine';

describe('useRadarSyncEngine', () => {
  let unmountHook: (() => void) | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    mockState.focusCleanup = null;
    mockState.locationHandler = null;
    mockState.gazeHandler = null;
    mockState.onTelemetryUpdated = null;
    unmountHook = null;

    mockState.getAllPlaces.mockResolvedValue([
      new Place({
        id: 'place-home',
        name: 'Home',
        coordinate: { latitude: 16.81, longitude: 96.16 },
        radiusMeters: 150,
        icon: 'home',
      }),
    ]);

    act(() => {
      useLocationStore.getState().reset();
      usePairStore.setState({
        activePair: null,
        isLoading: false,
        loadPair: vi.fn().mockResolvedValue(null),
      });
    });
  });

  afterEach(() => {
    if (unmountHook) {
      unmountHook();
      unmountHook = null;
    }
  });

  it('loads pair & places on focus, broadcasts gaze, and sends false on focus blur', async () => {
    const loadPairMock = vi.fn().mockResolvedValue(null);
    act(() => {
      useLocationStore.getState().updateMyTelemetry({
        coordinate: { latitude: 16.8, longitude: 96.15 },
        batteryPercent: 80,
      });
      usePairStore.setState({ loadPair: loadPairMock });
    });

    const hook = renderHook(() => useRadarSyncEngine(), undefined);
    unmountHook = hook.unmount;

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(loadPairMock).toHaveBeenCalledTimes(1);
    expect(mockState.getAllPlaces).toHaveBeenCalledTimes(1);
    expect(hook.result.current.state.places).toEqual([
      {
        id: 'place-home',
        name: 'Home',
        latitude: 16.81,
        longitude: 96.16,
        radiusMeters: 150,
        icon: 'home',
      },
    ]);
    expect(mockState.sendPeerGaze).toHaveBeenCalledWith(true);
    expect(mockState.broadcastLocation).toHaveBeenCalledWith(
      expect.objectContaining({
        latitude: 16.8,
        longitude: 96.15,
        batteryPercent: 80,
      })
    );

    hook.unmount();
    unmountHook = null;

    expect(mockState.engineStop).toHaveBeenCalledTimes(1);
    expect(mockState.sendPeerGaze).toHaveBeenCalledWith(false);
  });

  it('joins pair room, processes incoming telemetry/gaze, and cleans up listeners', async () => {
    const pair = new Pair({
      id: 'pair-1',
      localDeviceId: 'dev-a',
      peerDeviceId: 'dev-b',
      peerName: 'Mina',
      peerPublicKey: 'ab'.repeat(32),
      createdAt: 1700000000000,
    });

    act(() => {
      usePairStore.setState({
        activePair: pair,
        loadPair: vi.fn().mockResolvedValue(pair),
      });
      useLocationStore.getState().updateMyTelemetry({
        coordinate: { latitude: 16.82, longitude: 96.17 },
      });
    });

    const hook = renderHook(() => useRadarSyncEngine(), undefined);
    unmountHook = hook.unmount;

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockState.joinPairRoom).toHaveBeenCalledWith(pair.getPairRoomId());
    expect(mockState.engineStart).toHaveBeenCalledTimes(1);

    await act(async () => {
      mockState.locationHandler?.({
        latitude: 16.85,
        longitude: 96.2,
        batteryPercent: 65,
        isCharging: false,
        motionActivity: 'Stationary',
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      mockState.locationHandler?.({
        latitude: 16.81,
        longitude: 96.16,
        batteryPercent: 64,
        isCharging: true,
        motionActivity: 'Walking',
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(hook.result.current.state.peerTelemetry.coordinate).toEqual({
      latitude: 16.81,
      longitude: 96.16,
    });
    expect(hook.result.current.state.peerTelemetry.motionActivity).toBe('Walking');
    expect(hook.result.current.state.hasPartnerCoordinate).toBe(true);
    expect(hook.result.current.state.latestBoundaryEvent?.placeName).toBe('Home');

    act(() => {
      mockState.gazeHandler?.(true);
    });
    expect(useLocationStore.getState().isPeerViewingMe).toBe(true);
    expect(mockState.broadcastLocation).toHaveBeenCalled();

    act(() => {
      hook.result.current.actions.dismissBoundaryEvent();
    });
    expect(hook.result.current.state.latestBoundaryEvent).toBeNull();

    hook.unmount();
    unmountHook = null;

    expect(mockState.unsubscribeLocation).toHaveBeenCalledTimes(1);
    expect(mockState.unsubscribeGaze).toHaveBeenCalledTimes(1);
  });

  it('uses deferred store reads for camera controls', async () => {
    const hook = renderHook(() => useRadarSyncEngine(), undefined);
    unmountHook = hook.unmount;

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const fitToCoordinates = vi.fn();
    const animateToRegion = vi.fn();
    hook.result.current.meta.mapRef.current = {
      fitToCoordinates,
      animateToRegion,
    } as unknown as MapView;

    act(() => {
      useLocationStore.getState().updateMyTelemetry({
        coordinate: { latitude: 16.8, longitude: 96.15 },
      });
      useLocationStore.getState().updatePeerTelemetry({
        coordinate: { latitude: 16.83, longitude: 96.19 },
      });
    });

    hook.result.current.actions.fitBothInView();
    expect(fitToCoordinates).toHaveBeenCalledWith(
      [
        { latitude: 16.8, longitude: 96.15 },
        { latitude: 16.83, longitude: 96.19 },
      ],
      expect.objectContaining({ animated: true })
    );

    hook.result.current.actions.centerOnPartner();
    expect(animateToRegion).toHaveBeenCalledWith(
      {
        latitude: 16.83,
        longitude: 96.19,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      },
      800
    );

    hook.result.current.actions.centerOnMe();
    expect(animateToRegion).toHaveBeenCalledWith(
      {
        latitude: 16.8,
        longitude: 96.15,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      },
      800
    );

    animateToRegion.mockClear();
    act(() => {
      useLocationStore.getState().setFocusedLocation({
        latitude: 16.85,
        longitude: 96.2,
        title: 'Junction City',
        note: 'Waiting here',
      });
    });

    expect(animateToRegion).toHaveBeenCalledWith(
      {
        latitude: 16.85,
        longitude: 96.2,
        latitudeDelta: 0.008,
        longitudeDelta: 0.008,
      },
      700
    );
    expect(hook.result.current.state.focusedLocation).toEqual({
      latitude: 16.85,
      longitude: 96.2,
      title: 'Junction City',
      note: 'Waiting here',
    });

    act(() => {
      hook.result.current.actions.clearFocusedLocation();
    });
    expect(hook.result.current.state.focusedLocation).toBeNull();
  });
});
