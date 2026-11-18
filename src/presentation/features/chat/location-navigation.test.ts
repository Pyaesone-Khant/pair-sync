import { describe, expect, it, vi } from 'vitest';
import {
  buildExternalMapsUrls,
  openInExternalMaps,
} from './location-navigation';

describe('location-navigation', () => {
  const sample = {
    latitude: 16.8052,
    longitude: 96.1561,
    title: 'Junction City',
  };

  it('builds Apple Maps primary + web fallback URLs on iOS and geo/Google Maps URLs on Android', () => {
    expect(buildExternalMapsUrls(sample, 'ios')).toEqual({
      primaryUrl: 'maps://?q=Junction%20City&ll=16.8052,96.1561',
      fallbackUrl: 'https://maps.apple.com/?ll=16.8052,96.1561&q=Junction%20City',
    });

    expect(buildExternalMapsUrls(sample, 'android')).toEqual({
      primaryUrl: 'geo:16.8052,96.1561?q=16.8052,96.1561(Junction%20City)',
      fallbackUrl: 'https://www.google.com/maps/search/?api=1&query=16.8052,96.1561',
    });
  });

  it('opens primary native maps URL when supported and falls back to HTTPS maps URL otherwise', async () => {
    const canOpenURL = vi.fn().mockResolvedValueOnce(true);
    const openURL = vi.fn().mockResolvedValue(undefined);

    await openInExternalMaps(sample, { canOpenURL, openURL }, 'ios');
    expect(openURL).toHaveBeenCalledWith('maps://?q=Junction%20City&ll=16.8052,96.1561');

    canOpenURL.mockResolvedValueOnce(false);
    openURL.mockClear();

    await openInExternalMaps(sample, { canOpenURL, openURL }, 'android');
    expect(openURL).toHaveBeenCalledWith(
      'https://www.google.com/maps/search/?api=1&query=16.8052,96.1561'
    );
  });
});
