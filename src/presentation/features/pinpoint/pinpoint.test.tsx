import React from 'react';
import { act } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockRouterBack = vi.fn();
const mockCanGoBack = vi.fn(() => true);

vi.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockRouterBack,
    canGoBack: mockCanGoBack,
  }),
}));

vi.mock('react-native-maps', () => ({
  default: () => null,
}));

import { useLocationStore } from '@/presentation/stores/location-store';
import { usePinpointStore } from '@/presentation/stores/pinpoint-store';
import { renderComponent, renderHook } from '@/test-utils/react-test-helpers';
import { usePinpointController } from '@/presentation/features/pinpoint/usePinpointController';
import { PinpointHeader } from '@/presentation/features/pinpoint/PinpointHeader';
import { PinpointRadiusCard } from '@/presentation/features/pinpoint/PinpointRadiusCard';

describe('Pinpoint Feature (usePinpointController & Floating HUD)', () => {
  const onConfirmCallback = vi.fn();
  const onCancelCallback = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    useLocationStore.setState({
      myTelemetry: {
        coordinate: null,
        batteryPercent: null,
        isCharging: false,
        motionActivity: 'Stationary',
        timestamp: null,
      },
    });
    usePinpointStore.getState().openPinpoint({
      coordinate: { latitude: 16.8, longitude: 96.15 },
      radiusMeters: 100,
      placeName: 'Home',
      onConfirm: onConfirmCallback,
      onCancel: onCancelCallback,
    });
  });

  it('confirms pinpoint selection, snaps to live GPS lazily, and updates radius', () => {
    const hook = renderHook(() => usePinpointController(), undefined);
    expect(hook.result.current.state.hasUserCoordinate).toBe(false);

    act(() => {
      useLocationStore.getState().updateMyTelemetry({
        coordinate: { latitude: 16.9, longitude: 96.2 },
      });
    });
    expect(hook.result.current.state.hasUserCoordinate).toBe(true);

    act(() => {
      hook.result.current.actions.setRadiusMeters(250);
    });
    expect(usePinpointStore.getState().radiusMeters).toBe(250);

    act(() => {
      hook.result.current.actions.confirm();
    });
    expect(onConfirmCallback).toHaveBeenCalledWith(
      { latitude: 16.8, longitude: 96.15 },
      250
    );
    expect(mockRouterBack).toHaveBeenCalledTimes(1);
    hook.unmount();
  });

  it('renders PinpointHeader and triggers back/done actions', () => {
    const onBack = vi.fn();
    const onDone = vi.fn();
    const view = renderComponent(
      <PinpointHeader
        topOffset={12}
        title="Home"
        coordinate={{ latitude: 16.8052, longitude: 96.1561 }}
        onBack={onBack}
        onDone={onDone}
      />
    );

    expect(view.textContent()).toContain('Home');
    expect(view.textContent()).toContain('16.8052°, 96.1561°');
    view.press(view.findByLabel('Back and Cancel'));
    view.press(view.findByLabel('Done'));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('renders PinpointRadiusCard presets and invokes radius selection and confirm', () => {
    const onSelectRadius = vi.fn();
    const onConfirm = vi.fn();
    const view = renderComponent(
      <PinpointRadiusCard
        bottomOffset={12}
        radiusMeters={150}
        onSelectRadius={onSelectRadius}
        onConfirm={onConfirm}
      />
    );

    expect(view.textContent()).toContain('150 meters');
    view.press(view.findByLabel('Set radius 500 meters'));
    view.press(view.findByLabel('Confirm Geofence Perimeter'));

    expect(onSelectRadius).toHaveBeenCalledWith(500);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    view.unmount();
  });
});
