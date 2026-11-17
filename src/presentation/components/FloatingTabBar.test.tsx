import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderComponent } from '@/test-utils/react-test-helpers';

vi.mock('react-native-reanimated', () => {
  const React = require('react');
  const AnimatedView = ({ children, ...props }: { children?: React.ReactNode }) =>
    React.createElement('AnimatedView', props, children);
  return {
    default: { View: AnimatedView },
    useSharedValue: (initial: number) => ({ value: initial }),
    useAnimatedStyle: (updater: () => Record<string, unknown>) => updater(),
    withSpring: (toValue: number) => toValue,
  };
});

import {
  FloatingTabBar,
  FloatingTabBarProps,
  resolveVisibleTabState,
  TabBarDescriptorMap,
  TabBarOptions,
} from '@/presentation/components/FloatingTabBar';

function buildTabBarProps(overrides?: {
  activeIndex?: number;
  unreadBadge?: string;
  preventDefaultOnPress?: boolean;
}): FloatingTabBarProps {
  const emit = vi.fn().mockImplementation(() => ({
    defaultPrevented: Boolean(overrides?.preventDefaultOnPress),
  }));
  const navigate = vi.fn();

  const routes = [
    { key: 'pinpoint-k', name: 'pinpoint' },
    { key: 'index-k', name: 'index' },
    { key: 'places-k', name: 'places' },
    { key: 'chat-k', name: 'chat' },
    { key: 'pair-k', name: 'pair' },
    { key: 'profile-k', name: 'profile' },
    { key: 'auth-k', name: 'auth/callback' },
  ];

  const descriptorEntries = routes.map((route) => {
    const titleMap: Record<string, string> = {
      index: 'Radar',
      places: 'Places',
      chat: 'Chat',
      pair: 'Pairing',
      profile: 'Profile',
    };

    const options: TabBarOptions = {
      title: titleMap[route.name] ?? route.name,
      tabBarIcon: ({ color, size }) =>
        React.createElement('rn-view', {
          'data-testid': `icon-${route.name}`,
          'data-color': color,
          'data-size': String(size),
        }),
    };

    if (route.name === 'chat' && overrides?.unreadBadge) {
      options.tabBarBadge = overrides.unreadBadge;
    }

    if (route.name === 'pinpoint') {
      options.href = null;
    }
    if (route.name === 'auth/callback') {
      options.hidden = true;
    }

    return [route.key, { options }] as const;
  });

  return {
    state: {
      index: overrides?.activeIndex ?? 1, // 'index' route (Radar)
      routes,
    },
    descriptors: Object.fromEntries(descriptorEntries) as TabBarDescriptorMap,
    navigation: {
      emit,
      navigate,
    },
    insets: { top: 0, right: 0, bottom: 20, left: 0 },
  };
}

describe('FloatingTabBar', () => {
  it('filters hidden routes cleanly and maps activeVisibleIndex accurately', () => {
    const props = buildTabBarProps({ activeIndex: 3 }); // 'chat' at state.index = 3
    const resolved = resolveVisibleTabState(props.state, props.descriptors);

    expect(resolved.visibleRoutes.map((r) => r.name)).toEqual([
      'index',
      'places',
      'chat',
      'pair',
      'profile',
    ]);
    expect(resolved.activeVisibleIndex).toBe(2);
  });

  it('renders icon + compact label for visible tabs, shows chat badge, and navigates on press', () => {
    const props = buildTabBarProps({ activeIndex: 1, unreadBadge: '7' });
    const view = renderComponent(<FloatingTabBar {...props} />);

    // Hidden routes should not render tabs
    expect(view.findByTestId('floating-tab-pinpoint')).toBeNull();
    expect(view.findByTestId('floating-tab-auth/callback')).toBeNull();

    // Visible tabs render icons + labels underneath
    expect(view.textContent()).toContain('Radar');
    expect(view.textContent()).toContain('Places');
    expect(view.textContent()).toContain('Chat');
    expect(view.textContent()).toContain('Pairing');
    expect(view.textContent()).toContain('Profile');

    // Unread chat badge renders
    expect(view.findByTestId('floating-tab-badge-chat')?.textContent).toBe('7');

    // Pressing unfocused tab navigates
    const chatTab = view.findByTestId('floating-tab-chat');
    expect(chatTab).not.toBeNull();
    view.press(chatTab);
    expect(props.navigation.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'tabPress', target: 'chat-k', canPreventDefault: true })
    );
    expect(props.navigation.navigate).toHaveBeenCalledWith('chat', undefined);

    // Pressing already focused tab does not trigger duplicate navigate
    (props.navigation.navigate as ReturnType<typeof vi.fn>).mockClear();
    view.press(view.findByTestId('floating-tab-index'));
    expect(props.navigation.navigate).not.toHaveBeenCalled();

    view.unmount();
  });
});
