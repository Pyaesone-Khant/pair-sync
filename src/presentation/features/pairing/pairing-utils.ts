import { PairingPayload } from '@/application/use-cases/pair-device.usecase';
import { computeSafetyNumber } from '@/presentation/utils/safety-number';

const DEFAULT_STALE_PAYLOAD_MS = 5 * 60 * 1000;

/**
 * Encodes a cryptographic pairing payload into a canonical `pairsync://pair` deep-link URL,
 * eliminating duplicated URL serialization across Share, Copy, and QR rendering paths.
 */
export function buildPairingInviteUrl(
  payload: PairingPayload | null,
  fallbackUrl = ''
): string {
  if (!payload) {
    return fallbackUrl;
  }

  return (
    `pairsync://pair?deviceId=${encodeURIComponent(payload.deviceId)}` +
    `&publicKey=${encodeURIComponent(payload.publicKey)}` +
    `&timestamp=${payload.timestamp}` +
    `&nonce=${encodeURIComponent(payload.nonce)}` +
    `&sig=${encodeURIComponent(payload.signature)}`
  );
}

/**
 * Computes a deterministic Signal-style numeric safety verification fingerprint from local and
 * remote public keys in order-independent lexical order.
 */
export function computeCombinedSafetyNumber(
  localPublicKey?: string,
  peerPublicKey?: string | null
): string {
  if (!localPublicKey) {
    return '';
  }
  if (peerPublicKey) {
    const combined = [localPublicKey, peerPublicKey].sort().join(':');
    return computeSafetyNumber(combined);
  }
  return computeSafetyNumber(localPublicKey);
}

/**
 * Checks whether imported clipboard/text content matches a supported PairSync invite URI or JSON payload.
 */
export function isValidPairingImportPayload(rawText: string): boolean {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return false;
  }
  return (
    trimmed.includes('deviceId=') ||
    trimmed.startsWith('pairsync://') ||
    trimmed.startsWith('{')
  );
}

/**
 * Determines whether a generated pairing QR payload has exceeded its freshness window
 * and should be rotated when returning to the Pairing screen.
 */
export function isPairingPayloadStale(
  payload: PairingPayload | null,
  nowMs: number = Date.now(),
  maxAgeMs: number = DEFAULT_STALE_PAYLOAD_MS
): boolean {
  if (!payload) {
    return false;
  }
  return nowMs - payload.timestamp > maxAgeMs;
}
