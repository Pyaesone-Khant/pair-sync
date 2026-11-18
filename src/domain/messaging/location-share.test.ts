import { describe, expect, it } from 'vitest';
import {
  encodeLocationShare,
  formatLocationShareSummary,
  LOCATION_SHARE_PREFIX,
  parseLocationShare,
  type LocationSharePayload,
} from './location-share';

describe('location-share domain codec', () => {
  const samplePayload: LocationSharePayload = {
    latitude: 16.80523,
    longitude: 96.15617,
    title: '  Home ',
    subtitle: ' Yankin Township, Yangon ',
    note: ' Waiting outside ',
    placeId: 'place-home',
    placeIcon: 'home',
    accuracyMeters: 12.4,
    capturedAt: 1710000000000,
  };

  it('encodes and parses a valid location share payload cleanly inside encrypted plaintext', () => {
    const encoded = encodeLocationShare(samplePayload);

    expect(encoded.startsWith(LOCATION_SHARE_PREFIX)).toBe(true);

    const parsed = parseLocationShare(encoded);
    expect(parsed).toEqual({
      latitude: 16.80523,
      longitude: 96.15617,
      title: 'Home',
      subtitle: 'Yankin Township, Yangon',
      note: 'Waiting outside',
      placeId: 'place-home',
      placeIcon: 'home',
      accuracyMeters: 12.4,
      capturedAt: 1710000000000,
    });
  });

  it('omits empty optional strings and normalizes blank title fallback', () => {
    const encoded = encodeLocationShare({
      latitude: 16.8,
      longitude: 96.15,
      title: '   ',
      subtitle: '   ',
      note: '',
      capturedAt: 1710000000000,
    });

    const parsed = parseLocationShare(encoded);
    expect(parsed).toEqual({
      latitude: 16.8,
      longitude: 96.15,
      title: 'Shared Location',
      capturedAt: 1710000000000,
    });
  });

  it('rejects out-of-range or non-finite coordinates when encoding or parsing', () => {
    expect(() =>
      encodeLocationShare({
        latitude: 95,
        longitude: 96.15,
        title: 'Invalid',
        capturedAt: 1710000000000,
      })
    ).toThrow('Invalid geographic coordinates');

    expect(parseLocationShare(`${LOCATION_SHARE_PREFIX}{"latitude":91,"longitude":10}`)).toBeNull();
    expect(parseLocationShare(`${LOCATION_SHARE_PREFIX}{"latitude":"NaN","longitude":10}`)).toBeNull();
  });

  it('returns null for ordinary chat messages, legacy coordinate pings, and malformed JSON', () => {
    expect(parseLocationShare('On my way')).toBeNull();
    expect(parseLocationShare('📍 Live Location: 16.8052°, 96.1562°')).toBeNull();
    expect(parseLocationShare(`${LOCATION_SHARE_PREFIX}{not-json`)).toBeNull();
    expect(parseLocationShare(`${LOCATION_SHARE_PREFIX}null`)).toBeNull();
  });

  it('formats a concise human-readable fallback summary with optional note', () => {
    expect(
      formatLocationShareSummary({
        latitude: 16.8052,
        longitude: 96.1562,
        title: 'Home',
        note: 'Waiting outside',
        capturedAt: 1710000000000,
      })
    ).toBe('📍 Home — Waiting outside');

    expect(
      formatLocationShareSummary({
        latitude: 16.8052,
        longitude: 96.1562,
        title: 'Kamayut Township',
        capturedAt: 1710000000000,
      })
    ).toBe('📍 Kamayut Township');
  });
});
