import { describe, it, expect } from 'vitest';
import { parseDeepLinkIntents } from '@/presentation/features/app-shell/deep-link-parser';

describe('parseDeepLinkIntents (App Shell Deep-Link Router)', () => {
  it('returns empty array for empty or unrecognized URLs', () => {
    expect(parseDeepLinkIntents('')).toEqual([]);
    expect(parseDeepLinkIntents('pairsync://home')).toEqual([]);
  });

  it('recognizes OAuth redirect callbacks and access tokens', () => {
    expect(parseDeepLinkIntents('pairsync://auth/callback#access_token=abc')).toEqual([
      { type: 'auth_callback', url: 'pairsync://auth/callback#access_token=abc' },
    ]);
    expect(parseDeepLinkIntents('pairsync://?access_token=xyz')).toEqual([
      { type: 'auth_callback', url: 'pairsync://?access_token=xyz' },
    ]);
  });

  it('recognizes logout and dev login deep links', () => {
    expect(parseDeepLinkIntents('pairsync://app?logout=1')).toEqual([{ type: 'logout' }]);
    expect(parseDeepLinkIntents('pairsync://app?login=1')).toEqual([{ type: 'dev_login' }]);
    expect(parseDeepLinkIntents('pairsync://app?dev_login=1')).toEqual([{ type: 'dev_login' }]);
  });

  it('recognizes audio and video call simulation deep links', () => {
    expect(parseDeepLinkIntents('pairsync://call/start')).toEqual([
      { type: 'call_start', isVideo: false },
    ]);
    expect(parseDeepLinkIntents('pairsync://app?call=start&video=1')).toEqual([
      { type: 'call_start', isVideo: true },
    ]);
    expect(parseDeepLinkIntents('pairsync://call/incoming?video=true')).toEqual([
      { type: 'call_incoming', isVideo: true },
    ]);
    expect(parseDeepLinkIntents('pairsync://call/end')).toEqual([{ type: 'call_end' }]);
  });

  it('parses pairing invite URLs when deviceId and publicKey are present', () => {
    const intents = parseDeepLinkIntents(
      'pairsync://pair?deviceId=dev-peer-1&publicKey=pub-key-abc'
    );
    expect(intents).toEqual([
      {
        type: 'pair_invite',
        peerDeviceId: 'dev-peer-1',
        peerPublicKey: 'pub-key-abc',
      },
    ]);

    expect(parseDeepLinkIntents('pairsync://pair?deviceId=only-id')).toEqual([]);
  });
});
