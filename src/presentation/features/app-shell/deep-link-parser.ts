export type DeepLinkIntent =
  | { type: 'auth_callback'; url: string }
  | { type: 'logout' }
  | { type: 'dev_login' }
  | { type: 'call_start'; isVideo: boolean }
  | { type: 'call_incoming'; isVideo: boolean }
  | { type: 'call_end' }
  | { type: 'pair_invite'; peerDeviceId: string; peerPublicKey: string };

/**
 * Parses an incoming PairSync deep-link URL into typed intents without performing side effects.
 * Keeping parsing pure decouples Linking listeners from store/auth execution for deterministic testing.
 */
export function parseDeepLinkIntents(url: string): DeepLinkIntent[] {
  if (!url) {
    return [];
  }

  const intents: DeepLinkIntent[] = [];
  const isVideo = url.includes('video=1') || url.includes('video=true');

  if (url.includes('auth/callback') || url.includes('access_token')) {
    intents.push({ type: 'auth_callback', url });
  }

  if (url.includes('logout=1')) {
    intents.push({ type: 'logout' });
  }

  if (url.includes('login=1') || url.includes('dev_login=1')) {
    intents.push({ type: 'dev_login' });
  }

  if (url.includes('call=start') || url.includes('call/start')) {
    intents.push({ type: 'call_start', isVideo });
  }

  if (url.includes('call=incoming') || url.includes('call/incoming')) {
    intents.push({ type: 'call_incoming', isVideo });
  }

  if (url.includes('call=end') || url.includes('call/end')) {
    intents.push({ type: 'call_end' });
  }

  if (url.includes('pair?') || url.includes('pair/invite')) {
    const queryString = url.includes('?') ? url.split('?')[1] : '';
    const params = new URLSearchParams(queryString);
    const peerDeviceId = params.get('deviceId');
    const peerPublicKey = params.get('publicKey');
    if (peerDeviceId && peerPublicKey) {
      intents.push({
        type: 'pair_invite',
        peerDeviceId,
        peerPublicKey,
      });
    }
  }

  return intents;
}
