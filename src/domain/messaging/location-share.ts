/**
 * Versioned wire prefix embedded inside encrypted Double Ratchet plaintext so structured
 * location cards travel end-to-end encrypted without breaking CiphertextEnvelope or SQLite schemas.
 */
export const LOCATION_SHARE_PREFIX = '__PAIRSYNC_LOCATION_V1__:';

/**
 * Pure domain representation of a shared live-GPS location snapshot in Chat.
 */
export interface LocationSharePayload {
  latitude: number;
  longitude: number;
  title: string;
  subtitle?: string;
  note?: string;
  placeId?: string;
  placeIcon?: string;
  accuracyMeters?: number | null;
  capturedAt: number;
}

function isFiniteLatitude(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= -90 && value <= 90;
}

function isFiniteLongitude(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= -180 && value <= 180;
}

function trimOptional(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizePayload(raw: Record<string, unknown>): LocationSharePayload | null {
  if (!isFiniteLatitude(raw.latitude) || !isFiniteLongitude(raw.longitude)) {
    return null;
  }

  const title = trimOptional(raw.title) ?? 'Shared Location';
  const subtitle = trimOptional(raw.subtitle);
  const note = trimOptional(raw.note);
  const placeId = trimOptional(raw.placeId);
  const placeIcon = trimOptional(raw.placeIcon);
  const accuracyMeters =
    typeof raw.accuracyMeters === 'number' && Number.isFinite(raw.accuracyMeters) && raw.accuracyMeters >= 0
      ? raw.accuracyMeters
      : undefined;
  const capturedAt =
    typeof raw.capturedAt === 'number' && Number.isFinite(raw.capturedAt)
      ? raw.capturedAt
      : Date.now();

  const normalized: LocationSharePayload = {
    latitude: raw.latitude,
    longitude: raw.longitude,
    title,
    capturedAt,
  };

  if (subtitle) normalized.subtitle = subtitle;
  if (note) normalized.note = note;
  if (placeId) normalized.placeId = placeId;
  if (placeIcon) normalized.placeIcon = placeIcon;
  if (accuracyMeters !== undefined) normalized.accuracyMeters = accuracyMeters;

  return normalized;
}

/**
 * Validates and encodes a {@link LocationSharePayload} into an encrypted plaintext envelope string.
 */
export function encodeLocationShare(payload: LocationSharePayload): string {
  const normalized = normalizePayload({ ...payload });
  if (!normalized) {
    throw new Error('Invalid geographic coordinates');
  }
  return `${LOCATION_SHARE_PREFIX}${JSON.stringify(normalized)}`;
}

/**
 * Decodes an encrypted plaintext string into a {@link LocationSharePayload} when present,
 * returning null for ordinary chat messages or malformed payloads for graceful fallback.
 */
export function parseLocationShare(plaintext: string): LocationSharePayload | null {
  if (!plaintext.startsWith(LOCATION_SHARE_PREFIX)) {
    return null;
  }

  const jsonBody = plaintext.slice(LOCATION_SHARE_PREFIX.length);
  try {
    const parsed: unknown = JSON.parse(jsonBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return normalizePayload(parsed as Record<string, unknown>);
  } catch {
    return null;
  }
}

/**
 * Produces a concise human-readable fallback text representation for previews and notifications.
 */
export function formatLocationShareSummary(payload: LocationSharePayload): string {
  const title = payload.title.trim() || 'Shared Location';
  const note = trimOptional(payload.note);
  return note ? `📍 ${title} — ${note}` : `📍 ${title}`;
}
