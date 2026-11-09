import { Pair, PairStatus } from '../../domain/pairing/pair';
import { Place } from '../../domain/places/place';
import { CiphertextEnvelope } from '../../domain/messaging/ciphertext-envelope';

/**
 * Port for Pair lifecycle and identity storage.
 */
export interface IPairRepository {
  getActivePair(): Promise<Pair | null>;
  getAllPairs(): Promise<Pair[]>;
  getPairCount(): Promise<number>;
  savePair(pair: Pair): Promise<void>;
  updatePairStatus(id: string, status: PairStatus): Promise<void>;
  updatePeerProfile(id: string, name: string, avatarUrl?: string | null): Promise<void>;
  deletePair(id: string): Promise<void>;
}

export interface StoredMessageRecord {
  envelope: CiphertextEnvelope;
  direction: 'incoming' | 'outgoing';
  deliveryStatus: 'pending' | 'sent' | 'delivered' | 'read';
  isRead: boolean;
  readAt?: number | null;
}

/**
 * Port for encrypted message persistence.
 */
export interface IMessageRepository {
  saveEnvelope(
    envelope: CiphertextEnvelope,
    direction: 'incoming' | 'outgoing',
    deliveryStatus?: 'pending' | 'sent' | 'delivered' | 'read',
    isRead?: boolean
  ): Promise<void>;
  getRecentEnvelopes(limit?: number): Promise<CiphertextEnvelope[]>;
  getRecentStoredMessages(limit?: number): Promise<StoredMessageRecord[]>;
  markDelivered(id: string): Promise<void>;
  updateDeliveryStatus(
    id: string,
    status: 'pending' | 'sent' | 'delivered' | 'read'
  ): Promise<void>;
  getUnreadCount(): Promise<number>;
  markMessagesAsRead(messageIds: string[]): Promise<void>;
  markAllAsRead(): Promise<string[]>;
  getMessageDeliveryStatus(id: string): Promise<string | null>;
}

/**
 * Port for local geofenced Places persistence.
 */
export interface IPlaceRepository {
  getAllPlaces(): Promise<Place[]>;
  getPlaceById(id: string): Promise<Place | null>;
  savePlace(place: Place): Promise<void>;
  deletePlace(id: string): Promise<void>;
}
