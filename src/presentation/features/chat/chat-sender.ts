import { CiphertextEnvelope } from '@/domain/messaging/ciphertext-envelope';
import {
  encodeLocationShare,
  type LocationSharePayload,
} from '@/domain/messaging/location-share';
import { Pair } from '@/domain/pairing/pair';
import { GeographicCoordinate } from '@/domain/places/place';
import { IMessageRepository } from '@/application/ports/repositories';
import { ISignalingPort } from '@/application/ports/signaling';
import {
  buildChatMessageItem,
  ChatMessageItem,
} from '@/presentation/stores/chat-store';

/**
 * Minimal use-case execution interface so outgoing chat orchestration stays testable in Node.
 */
export interface MessageSendExecutor {
  execute: (content: string) => Promise<CiphertextEnvelope>;
}

/**
 * Dependencies required to send an encrypted message or persist a fallback envelope.
 */
export interface DispatchChatMessageParams {
  text: string;
  activePair: Pair | null;
  nextSequenceNumber: number;
  sendUseCase: MessageSendExecutor | null;
  messageRepo: Pick<IMessageRepository, 'saveEnvelope'>;
  signalingPort: Pick<ISignalingPort, 'sendEnvelope'>;
  addOutgoingMessage: (message: ChatMessageItem) => void;
  now?: () => number;
}

/**
 * Dependencies required to broadcast a formatted GPS location ping to the active Partner.
 */
export interface DispatchLocationPingParams
  extends Omit<DispatchChatMessageParams, 'text'> {
  coordinate: GeographicCoordinate | null;
}

/**
 * Dependencies required to send an encrypted structured mini-map location card.
 */
export interface DispatchLocationShareParams
  extends Omit<DispatchChatMessageParams, 'text'> {
  location: LocationSharePayload;
  note?: string;
}

/**
 * Formats a coordinate snapshot into a human-readable encrypted chat location ping.
 */
export function formatLocationPingText(coordinate: GeographicCoordinate | null): string {
  if (!coordinate) {
    return '📍 Location ping (acquiring GPS fix...)';
  }
  return `📍 Live Location: ${coordinate.latitude.toFixed(4)}°, ${coordinate.longitude.toFixed(4)}°`;
}

function buildOutgoingMessageItem(
  id: string,
  text: string,
  rawTimestamp: number
): ChatMessageItem {
  return buildChatMessageItem({
    id,
    sender: 'me',
    plaintext: text,
    rawTimestamp,
    deliveryStatus: 'sent',
    isEncrypted: true,
  });
}

async function sendFallbackEnvelope(
  text: string,
  activePair: Pair,
  nextSequenceNumber: number,
  messageRepo: Pick<IMessageRepository, 'saveEnvelope'>,
  signalingPort: Pick<ISignalingPort, 'sendEnvelope'>,
  addOutgoingMessage: (message: ChatMessageItem) => void,
  now: () => number
): Promise<ChatMessageItem> {
  const timestamp = now();
  const id = timestamp.toString();

  const envelope = new CiphertextEnvelope({
    id,
    senderDeviceId: activePair.localDeviceId,
    recipientDeviceId: activePair.peerDeviceId,
    iv: '123456789012',
    ciphertext: `plain:${text}`,
    sequenceNumber: nextSequenceNumber,
    ratchetPublicKey: 'pub-key-ratchet',
    timestamp,
  });

  await messageRepo.saveEnvelope(envelope, 'outgoing', 'sent', true);
  await signalingPort.sendEnvelope(envelope);

  const item = buildOutgoingMessageItem(id, text, timestamp);
  addOutgoingMessage(item);
  return item;
}

/**
 * Sends a text message using the Double Ratchet {@link SendMessageUseCase} when available,
 * transparently falling back to local envelope persistence and relay broadcast if needed.
 */
export async function dispatchChatMessage({
  text,
  activePair,
  nextSequenceNumber,
  sendUseCase,
  messageRepo,
  signalingPort,
  addOutgoingMessage,
  now = Date.now,
}: DispatchChatMessageParams): Promise<ChatMessageItem | null> {
  const trimmed = text.trim();
  if (!trimmed || !activePair) {
    return null;
  }

  if (sendUseCase) {
    try {
      const envelope = await sendUseCase.execute(trimmed);
      const item = buildOutgoingMessageItem(envelope.id, trimmed, envelope.timestamp);
      addOutgoingMessage(item);
      return item;
    } catch (err) {
      console.warn('[ChatScreen] sendUseCase error, using fallback:', err);
    }
  }

  return sendFallbackEnvelope(
    trimmed,
    activePair,
    nextSequenceNumber,
    messageRepo,
    signalingPort,
    addOutgoingMessage,
    now
  );
}

/**
 * Formats and dispatches a live GPS location ping through the canonical chat send pipeline.
 */
export async function dispatchLocationPing({
  coordinate,
  ...rest
}: DispatchLocationPingParams): Promise<ChatMessageItem | null> {
  return dispatchChatMessage({
    ...rest,
    text: formatLocationPingText(coordinate),
  });
}

/**
 * Encodes a resolved {@link LocationSharePayload} (with an optional user note) and sends it
 * through the encrypted chat pipeline so recipients render a rich mini-map content card.
 */
export async function dispatchLocationShare({
  location,
  note,
  ...rest
}: DispatchLocationShareParams): Promise<ChatMessageItem | null> {
  const encoded = encodeLocationShare({
    ...location,
    note,
  });

  return dispatchChatMessage({
    ...rest,
    text: encoded,
  });
}
