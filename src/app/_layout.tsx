import React, { useCallback } from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme, View, ActivityIndicator, StyleSheet } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

import { AnimatedSplashOverlay } from '@/presentation/components/animated-icon';
import AppTabs from '@/presentation/components/app-tabs';
import PinpointScreen from '@/app/pinpoint';
import { LoginScreen } from '@/presentation/screens/LoginScreen';
import { CallModal } from '@/presentation/components/CallModal';
import { useAuthBootstrap } from '@/presentation/features/app-shell/useAuthBootstrap';
import { useCallRingtoneController } from '@/presentation/features/app-shell/useCallRingtoneController';
import { useDeepLinkCoordinator } from '@/presentation/features/app-shell/useDeepLinkCoordinator';
import { useGlobalSignalingBridge } from '@/presentation/features/app-shell/useGlobalSignalingBridge';
import { useAuthStore } from '@/presentation/stores/auth-store';
import { usePairStore } from '@/presentation/stores/pair-store';
import { usePinpointStore } from '@/presentation/stores/pinpoint-store';
import { getSignalingChannel } from '@/infrastructure/network/supabase-signaling-channel';
import { DesignTokens } from '@/constants/theme';

// Complete WebBrowser OAuth session if returning from Google / Supabase redirect
WebBrowser.maybeCompleteAuthSession();
SplashScreen.preventAutoHideAsync();

/**
 * Root Expo Router App Shell.
 * Composes session bootstrap, deep-link routing, Realtime signaling bridge, and telephony HUD.
 */
export default function TabLayout() {
  const colorScheme = useColorScheme();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const isPinpointOpen = usePinpointStore((state) => state.isOpen);

  useAuthBootstrap();
  useDeepLinkCoordinator();
  useGlobalSignalingBridge();
  useCallRingtoneController();

  const handleHangupSignal = useCallback((callId: string) => {
    const senderDeviceId = usePairStore.getState().activePair?.localDeviceId ?? 'local-device';
    void getSignalingChannel().sendCallSignal({
      type: 'hangup',
      callId,
      senderDeviceId,
      timestamp: Date.now(),
    });
  }, []);

  const handleAnswerSignal = useCallback((callId: string) => {
    const senderDeviceId = usePairStore.getState().activePair?.localDeviceId ?? 'local-device';
    void getSignalingChannel().sendCallSignal({
      type: 'answer',
      callId,
      senderDeviceId,
      timestamp: Date.now(),
    });
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AnimatedSplashOverlay />
        {!isInitialized ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={DesignTokens.colors.accentCyan} />
          </View>
        ) : !isAuthenticated ? (
          <LoginScreen />
        ) : (
          <>
            <AppTabs />
            <CallModal
              onHangupSignal={handleHangupSignal}
              onAnswerSignal={handleAnswerSignal}
            />
            {isPinpointOpen ? <PinpointScreen /> : null}
          </>
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
