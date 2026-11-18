import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComponent } from '@/test-utils/react-test-helpers';
import { Pair } from '@/domain/pairing/pair';
import { BoundaryEvent } from '@/domain/places/boundary-event';
import { LocationStateMode } from '@/domain/location/location-state-machine';
import type { RadarSyncEngineResult } from '@/presentation/features/radar/useRadarSyncEngine';

const mockRefs = vi.hoisted(() => ({
  push: vi.fn(),
  initiateAudioCall: vi.fn(),
  fitBothInView: vi.fn(),
  centerOnPartner: vi.fn(),
  centerOnMe: vi.fn(),
  dismissBoundaryEvent: vi.fn(),
  syncResult: null as RadarSyncEngineResult | null,
}));

vi.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockRefs.push,
  }),
}));

vi.mock('react-native-maps', () => {
  const React = require('react');
  const MapView = ({ children, ...props }: { children?: React.ReactNode }) =>
    React.createElement('MapView', props, children);
  const Circle = (props: Record<string, unknown>) => React.createElement('MapCircle', props);
  const Marker = ({ children, ...props }: { children?: React.ReactNode }) =>
    React.createElement('MapMarker', props, children);
  return {
    default: MapView,
    Circle,
    Marker,
    PROVIDER_GOOGLE: 'google',
  };
});

vi.mock('@/presentation/hooks/useInitiateCall', () => ({
  useInitiateCall: () => ({
    initiateAudioCall: mockRefs.initiateAudioCall,
    initiateVideoCall: vi.fn(),
  }),
}));

vi.mock('@/presentation/features/radar/useRadarSyncEngine', () => ({
  useRadarSyncEngine: () => mockRefs.syncResult,
}));

vi.mock('@/presentation/components/UserMarker', () => {
  const React = require('react');
  return {
    UserMarker: (props: Record<string, unknown>) => React.createElement('UserMarker', props),
  };
});

vi.mock('@/presentation/components/PartnerMarker', () => {
  const React = require('react');
  return {
    PartnerMarker: (props: Record<string, unknown>) => React.createElement('PartnerMarker', props),
  };
});

vi.mock('@/presentation/components/BoundaryEventBanner', () => {
  const React = require('react');
  return {
    BoundaryEventBanner: ({
      event,
      onDismiss,
    }: {
      event: BoundaryEvent | null;
      onDismiss: () => void;
    }) =>
      event
        ? React.createElement(
            'button',
            { 'data-testid': 'boundary-banner-dismiss', onClick: onDismiss },
            event.placeName
          )
        : null,
  };
});

vi.mock('@/presentation/components/PartnerStatusCard', () => {
  const React = require('react');
  return {
    PartnerStatusCard: ({
      partnerName,
      onInitiateCall,
      onOpenChat,
    }: {
      partnerName: string;
      onInitiateCall: () => void;
      onOpenChat: () => void;
    }) =>
      React.createElement(
        'div',
        { 'data-testid': 'partner-status-card' },
        React.createElement('span', null, partnerName),
        React.createElement(
          'button',
          { 'data-testid': 'partner-call-btn', onClick: onInitiateCall },
          'Call'
        ),
        React.createElement(
          'button',
          { 'data-testid': 'partner-chat-btn', onClick: onOpenChat },
          'Chat'
        )
      ),
  };
});

import { RadarView } from '@/presentation/features/radar';

function buildSyncState(overrides?: Partial<RadarSyncEngineResult['state']>): RadarSyncEngineResult {
  return {
    state: {
      activePair: null,
      places: [],
      currentMode: LocationStateMode.Stationary,
      latestBoundaryEvent: null,
      myTelemetry: {
        coordinate: { latitude: 16.8, longitude: 96.15 },
        batteryPercent: 85,
        isCharging: false,
        motionActivity: 'Stationary',
        timestamp: 1000,
      },
      peerTelemetry: {
        coordinate: null,
        batteryPercent: null,
        isCharging: false,
        motionActivity: 'Stationary',
        timestamp: null,
      },
      initialCenter: { latitude: 16.8, longitude: 96.15 },
      partnerDisplayName: 'Partner',
      partnerAvatarUrl: undefined,
      partnerInitials: 'P',
      hasPartnerCoordinate: false,
      focusedLocation: null,
      ...overrides,
    },
    actions: {
      fitBothInView: mockRefs.fitBothInView,
      centerOnPartner: mockRefs.centerOnPartner,
      centerOnMe: mockRefs.centerOnMe,
      dismissBoundaryEvent: mockRefs.dismissBoundaryEvent,
      clearFocusedLocation: vi.fn(),
    },
    meta: {
      mapRef: { current: null },
    },
  };
}

describe('RadarView compound components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefs.syncResult = buildSyncState();
  });

  it('renders unbonded prompt card & hides partner center button when unpaired', () => {
    const view = renderComponent(
      <RadarView.Provider>
        <RadarView.Hud />
        <RadarView.BottomDeck />
      </RadarView.Provider>
    );

    expect(view.textContent()).toContain('PairSync');
    expect(view.textContent()).toContain('Stationary');
    expect(view.findByLabel('Fit peers in view')).not.toBeNull();
    expect(view.findByLabel('Center on partner')).toBeNull();
    expect(view.findByLabel('Center on my location')).not.toBeNull();
    expect(view.findByLabel('Manage Safe Places')).not.toBeNull();

    expect(view.textContent()).toContain('No Paired Partner');
    const pairBtn = view.findByTestId('unbonded-pair-cta');
    expect(pairBtn).not.toBeNull();
    view.press(pairBtn);
    expect(mockRefs.push).toHaveBeenCalledWith('/pair');

    view.unmount();
  });

  it('wires HUD controls, map markers/geofences, and paired partner actions', () => {
    const activePair = new Pair({
      id: 'pair-1',
      localDeviceId: 'dev-a',
      peerDeviceId: 'dev-b',
      peerName: 'Hana',
      peerPublicKey: 'cd'.repeat(32),
      createdAt: 1700000000000,
    });

    const event = new BoundaryEvent({
      id: 'evt-1',
      type: 'arrived',
      placeId: 'p-1',
      placeName: 'Cafe',
      subject: 'peer',
      timestamp: Date.now(),
    });

    mockRefs.syncResult = buildSyncState({
      activePair,
      partnerDisplayName: 'Hana',
      partnerInitials: 'H',
      hasPartnerCoordinate: true,
      peerTelemetry: {
        coordinate: { latitude: 16.82, longitude: 96.18 },
        batteryPercent: 72,
        isCharging: false,
        motionActivity: 'Walking',
        timestamp: 2000,
      },
      places: [
        {
          id: 'p-1',
          name: 'Cafe',
          latitude: 16.82,
          longitude: 96.18,
          radiusMeters: 120,
          icon: 'cafe',
        },
      ],
      latestBoundaryEvent: event,
    });

    const view = renderComponent(
      <RadarView.Provider>
        <RadarView.Canvas />
        <RadarView.Hud />
        <RadarView.BottomDeck />
      </RadarView.Provider>
    );

    expect(view.findAllByTag('MapCircle')).toHaveLength(1);
    expect(view.findAllByTag('MapMarker')).toHaveLength(1);
    expect(view.findAllByTag('UserMarker')).toHaveLength(1);
    expect(view.findAllByTag('PartnerMarker')).toHaveLength(1);

    view.press(view.findByTestId('boundary-banner-dismiss'));
    expect(mockRefs.dismissBoundaryEvent).toHaveBeenCalledTimes(1);

    view.press(view.findByLabel('Fit peers in view'));
    expect(mockRefs.fitBothInView).toHaveBeenCalledTimes(1);

    view.press(view.findByLabel('Center on partner'));
    expect(mockRefs.centerOnPartner).toHaveBeenCalledTimes(1);

    view.press(view.findByLabel('Center on my location'));
    expect(mockRefs.centerOnMe).toHaveBeenCalledTimes(1);

    view.press(view.findByLabel('Manage Safe Places'));
    expect(mockRefs.push).toHaveBeenCalledWith('/places');

    expect(view.findByTestId('partner-status-card')).not.toBeNull();
    expect(view.textContent()).toContain('Hana');

    view.press(view.findByTestId('partner-call-btn'));
    expect(mockRefs.initiateAudioCall).toHaveBeenCalledTimes(1);

    view.press(view.findByTestId('partner-chat-btn'));
    expect(mockRefs.push).toHaveBeenCalledWith('/chat');

    view.unmount();
  });
});
