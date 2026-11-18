import React, { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComponent } from '@/test-utils/react-test-helpers';
import { Pair, PairStatus } from '@/domain/pairing/pair';
import { Place } from '@/domain/places/place';
import { LOCATION_SHARE_PREFIX } from '@/domain/messaging/location-share';
import { ReceiveMessageUseCase } from '@/application/use-cases/receive-message.usecase';
import { usePairStore } from '@/presentation/stores/pair-store';
import { useChatStore } from '@/presentation/stores/chat-store';
import { useLocationStore } from '@/presentation/stores/location-store';

const mockRefs = vi.hoisted(() => ({
  push: vi.fn(),
  initiateAudioCall: vi.fn(),
  initiateVideoCall: vi.fn(),
  saveEnvelope: vi.fn().mockResolvedValue(undefined),
  sendEnvelope: vi.fn().mockResolvedValue(undefined),
  getRecentEnvelopes: vi.fn().mockResolvedValue([]),
  getActivePair: vi.fn().mockResolvedValue(null),
  getAllPlaces: vi.fn().mockResolvedValue([] as Place[]),
  getCurrentPosition: vi.fn().mockResolvedValue({
    coordinate: { latitude: 16.8052, longitude: 96.1561 },
    accuracyMeters: 10,
  }),
  reverseGeocode: vi.fn().mockResolvedValue({
    title: 'Pyay Road',
    subtitle: 'Kamayut, Yangon',
  }),
  openInExternalMaps: vi.fn().mockResolvedValue(undefined),
  initChat: vi.fn().mockResolvedValue(undefined),
  setChatFocused: vi.fn().mockResolvedValue(undefined),
  addOutgoingMessage: vi.fn(),
}));

vi.mock('expo-router', () => ({
  useRouter: () => ({ push: mockRefs.push }),
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require('react');
    React.useEffect(() => cb(), [cb]);
  },
}));

vi.mock('@/presentation/hooks/useInitiateCall', () => ({
  useInitiateCall: () => ({
    initiateAudioCall: mockRefs.initiateAudioCall,
    initiateVideoCall: mockRefs.initiateVideoCall,
  }),
}));

vi.mock('@/infrastructure/database/database-client', () => ({
  getDatabaseClient: () => ({
    getRepositories: () => ({
      pairRepo: { getActivePair: mockRefs.getActivePair },
      placeRepo: { getAllPlaces: mockRefs.getAllPlaces },
      messageRepo: {
        saveEnvelope: mockRefs.saveEnvelope,
        getRecentEnvelopes: mockRefs.getRecentEnvelopes,
      },
    }),
  }),
}));

vi.mock('@/infrastructure/location/expo-location-gateway', () => ({
  ExpoLocationSnapshotGateway: class MockGateway {
    public getCurrentPosition = mockRefs.getCurrentPosition;
    public reverseGeocode = mockRefs.reverseGeocode;
  },
}));

vi.mock('@/presentation/features/chat/location-navigation', () => ({
  openInExternalMaps: mockRefs.openInExternalMaps,
}));

vi.mock('@/infrastructure/network/supabase-signaling-channel', () => ({
  getSignalingChannel: () => ({
    sendEnvelope: mockRefs.sendEnvelope,
  }),
}));

import {
  ChatViewProvider,
  useChatComposer,
  useChatView,
} from '@/presentation/features/chat/ChatContext';

describe('ChatContext / ChatViewProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefs.saveEnvelope.mockResolvedValue(undefined);
    mockRefs.sendEnvelope.mockResolvedValue(undefined);
    mockRefs.getRecentEnvelopes.mockResolvedValue([]);
    mockRefs.getActivePair.mockResolvedValue(null);
    mockRefs.getAllPlaces.mockResolvedValue([]);
    mockRefs.getCurrentPosition.mockResolvedValue({
      coordinate: { latitude: 16.8052, longitude: 96.1561 },
      accuracyMeters: 10,
    });
    mockRefs.reverseGeocode.mockResolvedValue({
      title: 'Pyay Road',
      subtitle: 'Kamayut, Yangon',
    });
    mockRefs.openInExternalMaps.mockResolvedValue(undefined);
    mockRefs.initChat.mockResolvedValue(undefined);
    mockRefs.setChatFocused.mockResolvedValue(undefined);
    act(() => {
      useLocationStore.getState().reset();
      usePairStore.setState({
        activePair: null,
        isLoading: false,
        loadPair: vi.fn().mockResolvedValue(null),
      });
      useChatStore.setState({
        messages: [],
        unreadCount: 0,
        isChatFocused: false,
        init: mockRefs.initChat,
        setChatFocused: mockRefs.setChatFocused,
        addOutgoingMessage: mockRefs.addOutgoingMessage,
      });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('derives unpaired state and manages focus read-ACK lifecycle', () => {
    const capturedView: { current: ReturnType<typeof useChatView> | null } = { current: null };

    function Probe() {
      capturedView.current = useChatView();
      return null;
    }

    const view = renderComponent(
      <ChatViewProvider>
        <Probe />
      </ChatViewProvider>
    );

    expect(mockRefs.initChat).toHaveBeenCalledTimes(1);
    expect(mockRefs.setChatFocused).toHaveBeenCalledWith(true);
    expect(capturedView.current?.state.isPaired).toBe(false);
    expect(capturedView.current?.state.hasMessages).toBe(false);

    capturedView.current?.actions.openPairing();
    expect(mockRefs.push).toHaveBeenCalledWith('/pair');

    view.unmount();
    expect(mockRefs.setChatFocused).toHaveBeenCalledWith(false);
  });

  it('isolates composer state and dispatches voice/video calls and messages without thrashing ChatView consumers', async () => {
    const pair = new Pair({
      id: 'pair-1',
      localDeviceId: 'dev-a',
      peerDeviceId: 'dev-b',
      peerName: 'Mina',
      peerPublicKey: 'aa'.repeat(32),
      status: PairStatus.Active,
      createdAt: 1700000000000,
    });
    mockRefs.getActivePair.mockResolvedValue(pair);

    act(() => {
      usePairStore.setState({
        activePair: pair,
        loadPair: vi.fn().mockResolvedValue(pair),
      });
      useLocationStore.getState().updateMyTelemetry({
        coordinate: { latitude: 16.8052, longitude: 96.1561 },
      });
    });

    let threadRenderCount = 0;
    const capturedView: { current: ReturnType<typeof useChatView> | null } = { current: null };
    const capturedComposer: { current: ReturnType<typeof useChatComposer> | null } = {
      current: null,
    };

    const ThreadConsumer = React.memo(function ThreadConsumer() {
      threadRenderCount += 1;
      capturedView.current = useChatView();
      return null;
    });

    function ComposerConsumer() {
      capturedComposer.current = useChatComposer();
      return null;
    }

    const view = renderComponent(
      <ChatViewProvider>
        <ThreadConsumer />
        <ComposerConsumer />
      </ChatViewProvider>
    );

    const rendersAfterMount = threadRenderCount;
    expect(capturedView.current?.state.isPaired).toBe(true);
    expect(capturedView.current?.state.partnerDisplayName).toBe('Mina');
    expect(capturedComposer.current?.canSend).toBe(false);

    act(() => {
      capturedComposer.current?.setInputText('Secret note');
    });

    expect(capturedComposer.current?.inputText).toBe('Secret note');
    expect(capturedComposer.current?.canSend).toBe(true);
    // Thread consumer MUST NOT re-render when typing in composer!
    expect(threadRenderCount).toBe(rendersAfterMount);

    await act(async () => {
      await capturedComposer.current?.submitMessage();
    });

    expect(capturedComposer.current?.inputText).toBe('');
    expect(capturedComposer.current?.canSend).toBe(false);
    expect(mockRefs.addOutgoingMessage).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Secret note', sender: 'me' })
    );

    await act(async () => {
      await capturedView.current?.actions.openLocationShareSheet();
    });

    expect(capturedView.current?.state.locationShareSheetVisible).toBe(true);
    expect(capturedView.current?.state.locationDraft).toMatchObject({
      latitude: 16.8052,
      longitude: 96.1561,
      title: 'Pyay Road',
      subtitle: 'Kamayut, Yangon · ±10m',
    });

    await act(async () => {
      await capturedView.current?.actions.confirmLocationShare('Waiting outside');
    });

    expect(capturedView.current?.state.locationShareSheetVisible).toBe(false);
    expect(mockRefs.addOutgoingMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        text: '📍 Pyay Road — Waiting outside',
        location: expect.objectContaining({
          latitude: 16.8052,
          longitude: 96.1561,
          title: 'Pyay Road',
          note: 'Waiting outside',
        }),
      })
    );
    expect(mockRefs.saveEnvelope).toHaveBeenCalledTimes(2);
    const savedEnvelope = mockRefs.saveEnvelope.mock.calls[1][0];
    const decryptedLocationPlaintext = await ReceiveMessageUseCase.decryptEnvelope(savedEnvelope);
    expect(decryptedLocationPlaintext.startsWith(LOCATION_SHARE_PREFIX)).toBe(true);
    expect(decryptedLocationPlaintext).toContain('"title":"Pyay Road"');
    expect(decryptedLocationPlaintext).toContain('"note":"Waiting outside"');

    const cardTarget = {
      latitude: 16.8052,
      longitude: 96.1561,
      title: 'Home',
      note: 'At the gate',
      capturedAt: 1700000000000,
    };

    act(() => {
      capturedView.current?.actions.openLocationCardActions(cardTarget);
    });
    expect(capturedView.current?.state.selectedLocationCard).toEqual(cardTarget);

    act(() => {
      capturedView.current?.actions.viewLocationOnRadar();
    });
    expect(useLocationStore.getState().focusedLocation).toEqual({
      latitude: 16.8052,
      longitude: 96.1561,
      title: 'Home',
      note: 'At the gate',
    });
    expect(mockRefs.push).toHaveBeenCalledWith('/');
    expect(capturedView.current?.state.selectedLocationCard).toBeNull();

    act(() => {
      capturedView.current?.actions.openLocationCardActions(cardTarget);
    });
    await act(async () => {
      await capturedView.current?.actions.openLocationInExternalMaps();
    });
    expect(mockRefs.openInExternalMaps).toHaveBeenCalledWith(cardTarget);
    expect(capturedView.current?.state.selectedLocationCard).toBeNull();

    capturedView.current?.actions.initiateVoiceCall();
    capturedView.current?.actions.initiateVideoCall();
    expect(mockRefs.initiateAudioCall).toHaveBeenCalledTimes(1);
    expect(mockRefs.initiateVideoCall).toHaveBeenCalledTimes(1);

    view.unmount();
  });

  it('auto-scrolls on content size change when near bottom, suppresses partner scroll when scrolled up, and forces scroll on outgoing send', () => {
    const capturedView: { current: ReturnType<typeof useChatView> | null } = { current: null };

    function Probe() {
      capturedView.current = useChatView();
      return null;
    }

    const view = renderComponent(
      <ChatViewProvider>
        <Probe />
      </ChatViewProvider>
    );

    const scrollToEndMock = vi.fn();
    if (capturedView.current) {
      capturedView.current.meta.flatListRef.current = {
        scrollToEnd: scrollToEndMock,
      } as never;
    }

    // Hydrate initial thread -> content size change anchors non-animatedly at bottom
    act(() => {
      useChatStore.setState({
        messages: [
          {
            id: 'm1',
            sender: 'partner',
            text: 'First',
            timestamp: '10:00 AM',
            rawTimestamp: 1000,
            deliveryStatus: 'read',
            isEncrypted: true,
          },
        ],
      });
    });

    act(() => {
      capturedView.current?.actions.handleThreadContentSizeChange();
    });
    expect(scrollToEndMock).toHaveBeenCalledWith({ animated: false });
    scrollToEndMock.mockClear();

    // Simulate user scrolling far up to read history
    act(() => {
      capturedView.current?.actions.handleThreadScrollBeginDrag();
      capturedView.current?.actions.handleThreadScroll({
        contentOffsetY: 100,
        layoutHeight: 600,
        contentHeight: 2000,
      });
    });

    // Partner sends a message -> content size change MUST NOT hijack scrolled-up position
    act(() => {
      useChatStore.setState((prev) => ({
        messages: [
          ...prev.messages,
          {
            id: 'm2',
            sender: 'partner',
            text: 'Incoming while reading history',
            timestamp: '10:01 AM',
            rawTimestamp: 2000,
            deliveryStatus: 'delivered',
            isEncrypted: true,
          },
        ],
      }));
    });
    act(() => {
      capturedView.current?.actions.handleThreadContentSizeChange();
    });
    expect(scrollToEndMock).not.toHaveBeenCalled();

    // User sends their own message -> MUST force animated scroll on content size change
    act(() => {
      useChatStore.setState((prev) => ({
        messages: [
          ...prev.messages,
          {
            id: 'm3',
            sender: 'me',
            text: 'Reply from me',
            timestamp: '10:02 AM',
            rawTimestamp: 3000,
            deliveryStatus: 'sent',
            isEncrypted: true,
          },
        ],
      }));
    });
    act(() => {
      capturedView.current?.actions.handleThreadContentSizeChange();
    });
    expect(scrollToEndMock).toHaveBeenCalledWith({ animated: true });

    view.unmount();
  });
});
