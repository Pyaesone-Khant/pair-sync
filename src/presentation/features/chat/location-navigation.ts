import { Linking, Platform } from 'react-native';

/**
 * Target coordinate and label opened in Apple Maps or Google Maps.
 */
export interface ExternalMapsTarget {
  latitude: number;
  longitude: number;
  title: string;
}

/**
 * Minimal React Native Linking slice injected for unit testing without native runtime.
 */
export interface LinkingAdapter {
  canOpenURL(url: string): Promise<boolean>;
  openURL(url: string): Promise<unknown>;
}

/**
 * Builds platform-appropriate native deep links and HTTPS web fallback URLs for external map apps.
 */
export function buildExternalMapsUrls(
  target: ExternalMapsTarget,
  platformOS: string = Platform.OS
): { primaryUrl: string; fallbackUrl: string } {
  const { latitude, longitude } = target;
  const encodedLabel = encodeURIComponent(target.title.trim() || 'Shared Location');

  if (platformOS === 'ios') {
    return {
      primaryUrl: `maps://?q=${encodedLabel}&ll=${latitude},${longitude}`,
      fallbackUrl: `https://maps.apple.com/?ll=${latitude},${longitude}&q=${encodedLabel}`,
    };
  }

  return {
    primaryUrl: `geo:${latitude},${longitude}?q=${latitude},${longitude}(${encodedLabel})`,
    fallbackUrl: `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
  };
}

/**
 * Opens the shared chat location in Apple Maps (iOS) or Google Maps / geo handler (Android),
 * falling back to HTTPS maps if the native URI scheme is unavailable.
 */
export async function openInExternalMaps(
  target: ExternalMapsTarget,
  linking: LinkingAdapter = Linking,
  platformOS: string = Platform.OS
): Promise<void> {
  const { primaryUrl, fallbackUrl } = buildExternalMapsUrls(target, platformOS);

  try {
    const supported = await linking.canOpenURL(primaryUrl);
    await linking.openURL(supported ? primaryUrl : fallbackUrl);
  } catch {
    await linking.openURL(fallbackUrl);
  }
}
