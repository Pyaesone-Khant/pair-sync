import React, { useCallback } from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { FloatingTabBar } from '@/presentation/components/FloatingTabBar';
import { useChatStore } from '@/presentation/stores/chat-store';

interface AndroidTabSpec {
  name: string;
  title: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
}

const ANDROID_TAB_SPECS: AndroidTabSpec[] = [
  { name: 'index', title: 'Radar', activeIcon: 'compass', inactiveIcon: 'compass-outline' },
  { name: 'places', title: 'Places', activeIcon: 'shield', inactiveIcon: 'shield-outline' },
  {
    name: 'chat',
    title: 'Chat',
    activeIcon: 'chatbubble',
    inactiveIcon: 'chatbubble-outline',
  },
  { name: 'pair', title: 'Pairing', activeIcon: 'qr-code', inactiveIcon: 'qr-code-outline' },
  {
    name: 'profile',
    title: 'Profile',
    activeIcon: 'person-circle',
    inactiveIcon: 'person-circle-outline',
  },
];

/**
 * Android-specific Expo Router tab navigator backed by {@link FloatingTabBar}.
 * Resolved automatically on Android via Metro `.android.tsx` platform extensions.
 */
export default function AppTabs() {
  const unreadCount = useChatStore((state) => state.unreadCount);

  const renderTabBar = useCallback(
    (props: Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0]) => (
      <FloatingTabBar
        state={props.state}
        descriptors={props.descriptors}
        emitter={props.emitter}
        navigateToTab={props.navigateToTab}
        insets={props.insets}
      />
    ),
    []
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: DesignTokens.colors.bgPrimary },
      }}
      tabBar={renderTabBar}>
      {ANDROID_TAB_SPECS.map((spec) => (
        <Tabs.Screen
          key={spec.name}
          name={spec.name}
          options={{
            title: spec.title,
            tabBarBadge:
              spec.name === 'chat' && unreadCount > 0
                ? unreadCount > 99
                  ? '99+'
                  : String(unreadCount)
                : undefined,
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons
                name={focused ? spec.activeIcon : spec.inactiveIcon}
                size={size}
                color={typeof color === 'string' ? color : DesignTokens.colors.textSecondary}
              />
            ),
          }}
        />
      ))}

      <Tabs.Screen name="pinpoint" options={{ href: null }} />
      <Tabs.Screen name="auth/callback" options={{ href: null }} />
    </Tabs>
  );
}
