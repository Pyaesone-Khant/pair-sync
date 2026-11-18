import React, { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComponent } from '@/test-utils/react-test-helpers';
import { Pair, PairStatus } from '@/domain/pairing/pair';
import type { ChatMessageItem } from '@/presentation/stores/chat-store';
import type {
  ChatComposerContextValue,
  ChatContextValue,
} from '@/presentation/features/chat/ChatContext';

const mockRefs = vi.hoisted(() => ({
  openLocationShareSheet: vi.fn(),
  closeLocationShareSheet: vi.fn(),
  refreshLocationDraft: vi.fn(),
  confirmLocationShare: vi.fn(),
  openLocationCardActions: vi.fn(),
  closeLocationCardActions: vi.fn(),
  viewLocationOnRadar: vi.fn(),
  openLocationInExternalMaps: vi.fn(),
  initiateVoiceCall: vi.fn(),
  initiateVideoCall: vi.fn(),
  openPairing: vi.fn(),
  scrollToEnd: vi.fn(),
  handleThreadScroll: vi.fn(),
  handleThreadScrollBeginDrag: vi.fn(),
  handleThreadContentSizeChange: vi.fn(),
  setInputText: vi.fn(),
  submitMessage: vi.fn(),
  chatView: null as ChatContextValue | null,
  composerState: null as ChatComposerContextValue | null,
}));

vi.mock('react-native-maps', () => {
  const React = require('react');
  const MapView = ({ children, ...props }: { children?: React.ReactNode }) =>
    React.createElement('MapView', props, children);
  const Marker = ({ children, ...props }: { children?: React.ReactNode }) =>
    React.createElement('MapMarker', props, children);
  return {
    default: MapView,
    Marker,
    PROVIDER_GOOGLE: 'google',
  };
});

vi.mock('expo-image', () => {
  const React = require('react');
  return {
    Image: (props: Record<string, unknown>) => React.createElement('ExpoImage', props),
  };
});

vi.mock('@/presentation/features/chat/ChatContext', () => ({
  useChatView: () => mockRefs.chatView,
  useChatComposer: () => mockRefs.composerState,
  ChatViewProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import { ChatView } from '@/presentation/features/chat';

function makeViewState(
  overrides?: Partial<ChatContextValue['state']>
): ChatContextValue {
  return {
    state: {
      activePair: null,
      isPaired: false,
      messages: [],
      hasMessages: false,
      partnerDisplayName: 'Partner',
      partnerAvatarUrl: undefined,
      partnerInitials: 'P',
      composerBottomPadding: 88,
      locationShareSheetVisible: false,
      locationDraft: null,
      locationDraftLoading: false,
      locationDraftError: null,
      locationSending: false,
      selectedLocationCard: null,
      ...overrides,
    },
    actions: {
      openLocationShareSheet: mockRefs.openLocationShareSheet,
      closeLocationShareSheet: mockRefs.closeLocationShareSheet,
      refreshLocationDraft: mockRefs.refreshLocationDraft,
      confirmLocationShare: mockRefs.confirmLocationShare,
      openLocationCardActions: mockRefs.openLocationCardActions,
      closeLocationCardActions: mockRefs.closeLocationCardActions,
      viewLocationOnRadar: mockRefs.viewLocationOnRadar,
      openLocationInExternalMaps: mockRefs.openLocationInExternalMaps,
      initiateVoiceCall: mockRefs.initiateVoiceCall,
      initiateVideoCall: mockRefs.initiateVideoCall,
      openPairing: mockRefs.openPairing,
      scrollToEnd: mockRefs.scrollToEnd,
      handleThreadScroll: mockRefs.handleThreadScroll,
      handleThreadScrollBeginDrag: mockRefs.handleThreadScrollBeginDrag,
      handleThreadContentSizeChange: mockRefs.handleThreadContentSizeChange,
    },
    meta: {
      flatListRef: { current: null },
      bottomInset: 34,
    },
  };
}

describe('ChatView compound components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefs.chatView = makeViewState();
    mockRefs.composerState = {
      inputText: '',
      canSend: false,
      setInputText: mockRefs.setInputText,
      submitMessage: mockRefs.submitMessage,
    };
  });

  it('renders UnpairedChatView CTA and routes to pairing on press', () => {
    const view = renderComponent(<ChatView.UnpairedState />);

    expect(view.textContent()).toContain('Chat');
    expect(view.textContent()).not.toContain('Encrypted Chat');
    expect(view.textContent()).toContain('No Paired Partner');

    const cta = view.findByTestId('chat-unpaired-pair-cta');
    expect(cta).not.toBeNull();
    view.press(cta);
    expect(mockRefs.openPairing).toHaveBeenCalledTimes(1);

    view.unmount();
  });

  it('renders paired header, empty thread, message bubbles across statuses, and composer actions', () => {
    const pair = new Pair({
      id: 'pair-1',
      localDeviceId: 'dev-a',
      peerDeviceId: 'dev-b',
      peerName: 'Mina',
      peerPublicKey: 'aa'.repeat(32),
      status: PairStatus.Active,
      createdAt: 1700000000000,
    });

    mockRefs.chatView = makeViewState({
      activePair: pair,
      isPaired: true,
      partnerDisplayName: 'Mina',
      partnerInitials: 'M',
      messages: [],
      hasMessages: false,
    });

    const emptyView = renderComponent(
      <>
        <ChatView.Header />
        <ChatView.Thread />
        <ChatView.Composer />
      </>
    );

    expect(emptyView.textContent()).toContain('Chat');
    expect(emptyView.textContent()).toContain('Mina');
    expect(emptyView.textContent()).toContain('E2EE Secured');
    expect(emptyView.textContent()).toContain('Zero-Knowledge Direct Link');

    viewPressLabel(emptyView, 'Start voice call');
    expect(mockRefs.initiateVoiceCall).toHaveBeenCalledTimes(1);
    viewPressLabel(emptyView, 'Start video call');
    expect(mockRefs.initiateVideoCall).toHaveBeenCalledTimes(1);
    viewPressLabel(emptyView, 'Share live location ping');
    expect(mockRefs.openLocationShareSheet).toHaveBeenCalledTimes(1);

    const disabledSend = emptyView.findByLabel('Send encrypted message');
    expect(disabledSend?.attributes['data-disabled']).toBe('true');
    emptyView.unmount();

    const sampleMessages: ChatMessageItem[] = [
      {
        id: 'm1',
        sender: 'me',
        text: 'On my way',
        timestamp: '10:00 AM',
        rawTimestamp: 1000,
        deliveryStatus: 'read',
        isEncrypted: true,
      },
      {
        id: 'm2',
        sender: 'partner',
        text: 'See you shortly',
        timestamp: '10:01 AM',
        rawTimestamp: 2000,
        deliveryStatus: 'delivered',
        isEncrypted: true,
      },
    ];

    mockRefs.chatView = makeViewState({
      activePair: pair,
      isPaired: true,
      partnerDisplayName: 'Mina',
      partnerInitials: 'M',
      messages: sampleMessages,
      hasMessages: true,
    });
    mockRefs.composerState = {
      inputText: 'Arriving now',
      canSend: true,
      setInputText: mockRefs.setInputText,
      submitMessage: mockRefs.submitMessage,
    };

    const activeView = renderComponent(
      <>
        <ChatView.Thread />
        <ChatView.Composer />
      </>
    );

    expect(activeView.textContent()).toContain('On my way');
    expect(activeView.textContent()).toContain('See you shortly');

    const sendBtn = activeView.findByLabel('Send encrypted message');
    expect(sendBtn?.attributes['data-disabled']).toBe('false');
    activeView.press(sendBtn);
    expect(mockRefs.submitMessage).toHaveBeenCalledTimes(1);

    activeView.unmount();
  });

  it('renders mini-map location cards in Thread, ShareLocationSheet preview with note-only input, and LocationActionsModal choices', () => {
    const sharedLocation = {
      latitude: 16.8052,
      longitude: 96.1561,
      title: 'Home',
      subtitle: 'Kamayut, Yangon · ±10m',
      note: 'Waiting downstairs',
      placeId: 'place-home',
      placeIcon: 'home',
      capturedAt: 1710000000000,
    };

    mockRefs.chatView = makeViewState({
      isPaired: true,
      hasMessages: true,
      messages: [
        {
          id: 'loc-1',
          sender: 'partner',
          text: '📍 Home — Waiting downstairs',
          location: sharedLocation,
          timestamp: '10:05 AM',
          rawTimestamp: 1710000000000,
          deliveryStatus: 'delivered',
          isEncrypted: true,
        },
      ],
      locationShareSheetVisible: true,
      locationDraft: sharedLocation,
      selectedLocationCard: sharedLocation,
    });

    const view = renderComponent(
      <>
        <ChatView.Thread />
        <ChatView.ShareLocationSheet />
        <ChatView.LocationActionsModal />
      </>
    );

    expect(view.textContent()).toContain('Home');
    expect(view.textContent()).toContain('Kamayut, Yangon · ±10m');
    expect(view.textContent()).toContain('Waiting downstairs');

    // Card tap opens choice modal
    const cardBtn = view.findByTestId('chat-location-card-loc-1');
    expect(cardBtn).not.toBeNull();
    view.press(cardBtn);
    expect(mockRefs.openLocationCardActions).toHaveBeenCalledWith(sharedLocation);

    // ShareLocationSheet keeps title read-only (only note input is editable) and map locked
    const noteInput = view.findByLabel('Optional location note');
    expect(noteInput).not.toBeNull();
    const notePropKey = noteInput
      ? Object.keys(noteInput).find((k) => k.startsWith('__reactProps$'))
      : undefined;
    const noteProps =
      noteInput && notePropKey
        ? ((noteInput as unknown as Record<string, { onChange?: (text: string) => void }>)[
            notePropKey
          ])
        : undefined;
    act(() => {
      noteProps?.onChange?.('  At cafe corner ');
    });

    const sendLocationBtn = view.findByTestId('share-location-confirm-btn');
    expect(sendLocationBtn).not.toBeNull();
    view.press(sendLocationBtn);
    expect(mockRefs.confirmLocationShare).toHaveBeenCalledWith('At cafe corner');

    // Choice modal triggers either Radar or External Maps
    view.press(view.findByTestId('location-action-radar'));
    expect(mockRefs.viewLocationOnRadar).toHaveBeenCalledTimes(1);

    view.press(view.findByTestId('location-action-maps'));
    expect(mockRefs.openLocationInExternalMaps).toHaveBeenCalledTimes(1);

    view.unmount();
  });
});

function viewPressLabel(
  view: ReturnType<typeof renderComponent>,
  label: string
): void {
  const node = view.findByLabel(label);
  expect(node).not.toBeNull();
  view.press(node);
}
