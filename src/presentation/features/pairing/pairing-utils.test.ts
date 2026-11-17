import { describe, expect, it } from 'vitest';
import { PairingPayload } from '@/application/use-cases/pair-device.usecase';
import { computeSafetyNumber } from '@/presentation/utils/safety-number';
import {
  buildPairingInviteUrl,
  computeCombinedSafetyNumber,
  isPairingPayloadStale,
  isValidPairingImportPayload,
} from '@/presentation/features/pairing/pairing-utils';

const samplePayload: PairingPayload = {
  deviceId: 'dev-1/special',
  publicKey: 'pk+value==',
  timestamp: 1700000000000,
  nonce: 'nonce-123',
  signature: 'sig=abc',
};

describe('pairing-utils', () => {
  it('builds URL-encoded pairsync://pair invite links and honors fallback URL when null', () => {
    expect(buildPairingInviteUrl(samplePayload)).toBe(
      'pairsync://pair?deviceId=dev-1%2Fspecial&publicKey=pk%2Bvalue%3D%3D&timestamp=1700000000000&nonce=nonce-123&sig=sig%3Dabc'
    );
    expect(buildPairingInviteUrl(null)).toBe('');
    expect(buildPairingInviteUrl(null, 'pairsync://pair/invite')).toBe('pairsync://pair/invite');
  });

  it('computes order-independent symmetric safety numbers cleanly', () => {
    const ab = computeCombinedSafetyNumber('key-alpha', 'key-beta');
    const ba = computeCombinedSafetyNumber('key-beta', 'key-alpha');
    expect(ab).toBe(ba);
    expect(ab).toBe(computeSafetyNumber('key-alpha:key-beta'));

    expect(computeCombinedSafetyNumber('key-alpha', null)).toBe(
      computeSafetyNumber('key-alpha')
    );
    expect(computeCombinedSafetyNumber(undefined, null)).toBe('');
  });

  it('validates recognized pairing payload text formats', () => {
    expect(isValidPairingImportPayload('pairsync://pair?deviceId=1')).toBe(true);
    expect(isValidPairingImportPayload('deviceId=abc&publicKey=def')).toBe(true);
    expect(isValidPairingImportPayload('  {"deviceId":"abc"}  ')).toBe(true);
    expect(isValidPairingImportPayload('')).toBe(false);
    expect(isValidPairingImportPayload('https://example.com/hello')).toBe(false);
  });

  it('checks pairing payload staleness against a 5-minute threshold', () => {
    expect(isPairingPayloadStale(null, 1700000500000)).toBe(false);
    expect(isPairingPayloadStale(samplePayload, 1700000200000)).toBe(false);
    expect(isPairingPayloadStale(samplePayload, 1700000300001)).toBe(true);
  });
});
