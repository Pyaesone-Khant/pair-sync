import React, { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComponent } from '@/test-utils/react-test-helpers';
import { useCallStore } from '@/presentation/stores/call-store';

const mockRefs = vi.hoisted(() => ({
  switchCamera: vi.fn(),
  toggleAudio: vi.fn(),
  toggleVideo: vi.fn(),
  hangupCall: vi.fn(),
}));

vi.mock('react-native-webrtc', () => {
  const React = require('react');
  return {
    RTCView: (props: Record<string, unknown>) => React.createElement('RTCView', props),
  };
});

vi.mock('expo-image', () => {
  const React = require('react');
  return {
    Image: (props: Record<string, unknown>) => React.createElement('ExpoImage', props),
  };
});

vi.mock('@/presentation/hooks/useWebRTCCall', () => ({
  useWebRTCCall: () => ({
    localStream: null,
    remoteStream: null,
    isFrontCamera: true,
    isAudioMuted: false,
    isVideoMuted: false,
    isPartnerVideoMuted: false,
    switchCamera: mockRefs.switchCamera,
    toggleAudio: mockRefs.toggleAudio,
    toggleVideo: mockRefs.toggleVideo,
    hangupCall: mockRefs.hangupCall,
  }),
}));

vi.mock('@/infrastructure/audio/sound-service', () => ({
  getSoundService: () => ({
    startRingback: vi.fn(),
    startRingtone: vi.fn(),
    stopRinging: vi.fn(),
  }),
}));

import { CallModal } from '@/presentation/components/CallModal';

describe('CallModal action buttons', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    act(() => {
      useCallStore.getState().reset();
    });
  });

  it('renders icon-only action buttons without text labels during audio calls', () => {
    act(() => {
      useCallStore.setState({
        status: 'connected',
        callId: 'audio-1',
        partnerName: 'Mina',
        isVideo: false,
        isCaller: true,
        isSpeakerOn: false,
      });
    });

    const view = renderComponent(<CallModal />);
    const muteBtn = view.findByLabel('Mute Microphone');
    const speakerBtn = view.findByLabel('Toggle Speaker');
    const endBtn = view.findByLabel('End Call');

    expect(muteBtn).not.toBeNull();
    expect(speakerBtn).not.toBeNull();
    expect(endBtn).not.toBeNull();

    expect(muteBtn?.textContent).toBe('');
    expect(speakerBtn?.textContent).toBe('');
    expect(view.textContent()).not.toContain('Mute');
    expect(view.textContent()).not.toContain('Speaker');

    view.press(muteBtn);
    expect(mockRefs.toggleAudio).toHaveBeenCalledTimes(1);

    view.press(speakerBtn);
    expect(useCallStore.getState().isSpeakerOn).toBe(true);

    view.unmount();
  });

  it('renders icon-only action buttons without text labels during video calls', () => {
    act(() => {
      useCallStore.setState({
        status: 'connected',
        callId: 'video-1',
        partnerName: 'Mina',
        isVideo: true,
        isCaller: true,
        isSpeakerOn: false,
      });
    });

    const view = renderComponent(<CallModal />);
    const flipBtn = view.findByLabel('Flip Camera');
    const videoBtn = view.findByLabel('Toggle Camera Video');
    const muteBtn = view.findByLabel('Mute Microphone');
    const speakerBtn = view.findByLabel('Toggle Speaker');

    expect(flipBtn?.textContent).toBe('');
    expect(videoBtn?.textContent).toBe('');
    expect(muteBtn?.textContent).toBe('');
    expect(speakerBtn?.textContent).toBe('');

    const content = view.textContent();
    expect(content).not.toContain('Flip');
    expect(content).not.toContain('Video On');
    expect(content).not.toContain('Video Off');
    expect(content).not.toContain('Mic');
    expect(content).not.toContain('Speaker');

    view.press(flipBtn);
    expect(mockRefs.switchCamera).toHaveBeenCalledTimes(1);
    view.press(videoBtn);
    expect(mockRefs.toggleVideo).toHaveBeenCalledTimes(1);
    view.press(muteBtn);
    expect(mockRefs.toggleAudio).toHaveBeenCalledTimes(1);

    view.unmount();
  });
});
