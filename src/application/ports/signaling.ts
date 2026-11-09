import { CiphertextEnvelope } from '../../domain/messaging/ciphertext-envelope';

export interface LocationTelemetryPayload {
  latitude: number;
  longitude: number;
  batteryPercent?: number | null;
  isCharging?: boolean | null;
  motionActivity?: string | null;
  timestamp?: number;
}

export type CallSignalType = 'offer' | 'answer' | 'ice-candidate' | 'hangup' | 'reject' | 'ready' | 'video-state';

export interface CallSignalPayload {
  type: CallSignalType;
  callId: string;
  senderDeviceId: string;
  callerName?: string;
  callerAvatarUrl?: string | null;
  sdp?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  candidate?: any;
  isVideo?: boolean;
  isVideoMuted?: boolean;
  timestamp: number;
}

export interface VideoFramePayload {
  frame: string;
  senderDeviceId: string;
  timestamp: number;
}

export interface MessageAckPayload {
  messageIds: string[];
  status: 'delivered' | 'read';
  senderDeviceId: string;
  timestamp: number;
}

export interface PeerProfilePayload {
  senderDeviceId: string;
  name: string;
  avatarUrl?: string | null;
  timestamp: number;
}

/**
 * Port for the ephemeral blind relay and real-time signaling channel (Supabase Realtime).
 * Adheres to ADR 0002, ADR 0005, and CONTEXT.md.
 */
export interface ISignalingPort {
  joinPairRoom(pairId: string): Promise<void>;
  leavePairRoom(): Promise<void>;

  sendEnvelope(envelope: CiphertextEnvelope): Promise<void>;
  broadcastLocation(telemetry: LocationTelemetryPayload): Promise<void>;
  sendPeerGaze(isViewing: boolean): Promise<void>;
  sendCallSignal(signal: CallSignalPayload): Promise<void>;
  sendVideoFrame(payload: VideoFramePayload): Promise<void>;
  sendMessageAck(ack: MessageAckPayload): Promise<void>;
  sendPeerProfile(profile: PeerProfilePayload): Promise<void>;

  onEnvelopeReceived(callback: (envelope: CiphertextEnvelope) => void): () => void;
  onLocationReceived(callback: (payload: LocationTelemetryPayload) => void): () => void;
  onPeerGazeReceived(callback: (isViewing: boolean) => void): () => void;
  onCallSignalReceived(callback: (signal: CallSignalPayload) => void): () => void;
  onVideoFrameReceived(callback: (payload: VideoFramePayload) => void): () => void;
  onMessageAckReceived(callback: (ack: MessageAckPayload) => void): () => void;
  onPeerProfileReceived(callback: (profile: PeerProfilePayload) => void): () => void;
}

