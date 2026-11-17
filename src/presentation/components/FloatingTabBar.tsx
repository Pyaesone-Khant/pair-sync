import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { DesignTokens } from '@/constants/theme';

const HIDDEN_TAB_ROUTE_NAMES = new Set(['pinpoint', 'auth/callback']);
const PILL_CONTAINER_HEIGHT = 62;
const PILL_HORIZONTAL_PADDING = 6;
const INDICATOR_VERTICAL_INSET = 5;
const INDICATOR_HORIZONTAL_GAP = 2;

const SPRING_CONFIG = {
  damping: 18,
  stiffness: 180,
  mass: 0.8,
} as const;

/**
 * Route descriptor entry supplied to {@link FloatingTabBar}.
 */
export interface TabBarRouteItem {
  key: string;
  name: string;
  params?: object;
}

/**
 * Navigator state slice supplied to {@link FloatingTabBar}.
 */
export interface TabBarNavigationState {
  index: number;
  routes: TabBarRouteItem[];
}

/**
 * Subset of tab screen options consumed by {@link FloatingTabBar}.
 */
export interface TabBarOptions {
  hidden?: boolean;
  href?: string | null;
  title?: string;
  tabBarHideOnKeyboard?: boolean;
  tabBarLabel?:
    | string
    | ((props: {
        focused: boolean;
        color: string;
        position: 'below-icon' | 'beside-icon';
        children: string;
      }) => React.ReactNode);
  tabBarAccessibilityLabel?: string;
  tabBarButtonTestID?: string;
  tabBarBadge?: string | number;
  tabBarIcon?: (props: {
    focused: boolean;
    color: string;
    size: number;
  }) => React.ReactNode;
}

/**
 * Descriptor map keyed by route key matching React Navigation's `BottomTabBarProps['descriptors']`.
 */
export type TabBarDescriptorMap = Record<
  string,
  {
    options?: TabBarOptions;
  }
>;

/**
 * Event emitter contract passed to `<Tabs tabBar={...}>` in Expo Router SDK 58 (`BottomTabView`).
 */
export interface TabBarEmitter {
  emit: ((event: {
    type: 'tabPress';
    target: string;
    canPreventDefault: true;
  }) => { defaultPrevented?: boolean }) &
    ((event: {
      type: 'tabLongPress';
      target: string;
    }) => unknown);
}

/**
 * Structural prop contract for {@link FloatingTabBar}, matching Expo Router v58 `<Tabs tabBar={...}>`.
 */
export interface FloatingTabBarProps {
  state: TabBarNavigationState;
  descriptors: TabBarDescriptorMap;
  emitter: TabBarEmitter;
  navigateToTab: (routeKey: string) => void;
  insets?: {
    top?: number;
    right?: number;
    bottom?: number;
    left?: number;
  };
}

/**
 * Result of filtering non-tab utility routes from bottom-tab navigator state.
 */
export interface VisibleTabStateResult {
  visibleRoutes: TabBarRouteItem[];
  activeVisibleIndex: number;
}

/**
 * Filters hidden utility routes (`pinpoint`, `auth/callback`, `href: null`, `hidden: true`)
 * out of tab bar rendering and resolves the active index within the visible tab list.
 */
export function resolveVisibleTabState(
  state: TabBarNavigationState,
  descriptors: TabBarDescriptorMap
): VisibleTabStateResult {
  const visibleRoutes = state.routes.filter((route) => {
    if (HIDDEN_TAB_ROUTE_NAMES.has(route.name)) {
      return false;
    }
    const options = descriptors[route.key]?.options;
    if (options?.hidden === true || options?.href === null) {
      return false;
    }
    return true;
  });

  const activeRouteKey = state.routes[state.index]?.key;
  const activeVisibleIndex = visibleRoutes.findIndex((route) => route.key === activeRouteKey);

  return {
    visibleRoutes,
    activeVisibleIndex,
  };
}

function resolveTabLabel(route: TabBarRouteItem, options?: TabBarOptions): string {
  if (typeof options?.tabBarLabel === 'string') {
    return options.tabBarLabel;
  }
  if (typeof options?.title === 'string') {
    return options.title;
  }
  return route.name;
}

/**
 * Floating animated pill bottom navigation bar tailored for Android,
 * rendering icons with compact labels and PairSync DesignTokens styling.
 */
export const FloatingTabBar = memo(function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: FloatingTabBarProps) {
  const [dimensions, setDimensions] = useState({ height: PILL_CONTAINER_HEIGHT, width: 0 });
  const [isKeyboardShown, setIsKeyboardShown] = useState(false);
  const hasMeasuredRef = useRef(false);
  const tabPositionX = useSharedValue(0);

  const focusedRouteKey = state.routes[state.index]?.key;
  const hideOnKeyboard = Boolean(
    focusedRouteKey && descriptors[focusedRouteKey]?.options?.tabBarHideOnKeyboard
  );

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardShown(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardShown(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const { visibleRoutes, activeVisibleIndex } = useMemo(
    () => resolveVisibleTabState(state, descriptors),
    [state, descriptors]
  );

  const innerWidth = Math.max(dimensions.width - PILL_HORIZONTAL_PADDING * 2, 0);
  const slotWidth = visibleRoutes.length > 0 ? innerWidth / visibleRoutes.length : 0;
  const indicatorWidth = Math.max(slotWidth - INDICATOR_HORIZONTAL_GAP * 2, 0);

  useEffect(() => {
    if (dimensions.width <= 0 || activeVisibleIndex < 0 || slotWidth <= 0) {
      return;
    }
    const targetX = slotWidth * activeVisibleIndex;
    if (!hasMeasuredRef.current) {
      tabPositionX.value = targetX;
      hasMeasuredRef.current = true;
      return;
    }
    tabPositionX.value = withSpring(targetX, SPRING_CONFIG);
  }, [activeVisibleIndex, dimensions.width, slotWidth, tabPositionX]);

  const animatedIndicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tabPositionX.value }],
  }));

  const onTabBarLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setDimensions((prev) =>
      prev.width === width && prev.height === height ? prev : { width, height }
    );
  }, []);

  if (visibleRoutes.length === 0 || (hideOnKeyboard && isKeyboardShown)) {
    return null;
  }

  const bottomOffset = Math.max(
    (insets?.bottom ?? 0) + DesignTokens.spacing.sm,
    DesignTokens.spacing.xl
  );

  return (
    <View style={[styles.outerWrapper, { bottom: bottomOffset }]} pointerEvents="box-none">
      <View onLayout={onTabBarLayout} style={styles.pillContainer}>
        {dimensions.width > 0 && activeVisibleIndex >= 0 ? (
          <Animated.View
            style={[
              styles.activeIndicator,
              {
                width: indicatorWidth,
                height: dimensions.height - INDICATOR_VERTICAL_INSET * 2,
              },
              animatedIndicatorStyle,
            ]}
          />
        ) : null}

        {visibleRoutes.map((route) => {
          const descriptor = descriptors[route.key];
          const options = descriptor?.options;
          const isFocused = state.routes[state.index]?.key === route.key;
          const label = resolveTabLabel(route, options);
          const color = isFocused
            ? DesignTokens.colors.accentCyan
            : DesignTokens.colors.textSecondary;
          const badge = options?.tabBarBadge;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const onLongPress = () => {
            emitter.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options?.tabBarAccessibilityLabel ?? label}
              testID={options?.tabBarButtonTestID ?? `floating-tab-${route.name}`}
              activeOpacity={0.8}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tabButton}>
              <View style={styles.iconContainer}>
                {options?.tabBarIcon?.({
                  focused: isFocused,
                  color,
                  size: 20,
                })}
                {badge !== undefined ? (
                  <View
                    testID={`floating-tab-badge-${route.name}`}
                    style={styles.badge}>
                    <Text style={styles.badgeText}>{String(badge)}</Text>
                  </View>
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                style={[styles.tabLabel, isFocused ? styles.tabLabelActive : styles.tabLabelIdle]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outerWrapper: {
    position: 'absolute',
    left: DesignTokens.spacing.xl,
    right: DesignTokens.spacing.xl,
    alignItems: 'center',
  },
  pillContainer: {
    width: '100%',
    height: PILL_CONTAINER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PILL_HORIZONTAL_PADDING,
    backgroundColor: DesignTokens.colors.overlayCard,
    borderRadius: DesignTokens.radii.full,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
  },
  activeIndicator: {
    position: 'absolute',
    left: PILL_HORIZONTAL_PADDING + INDICATOR_HORIZONTAL_GAP,
    top: INDICATOR_VERTICAL_INSET,
    backgroundColor: DesignTokens.colors.cyanTint,
    borderRadius: DesignTokens.radii.full,
    borderWidth: 1,
    borderColor: DesignTokens.colors.cyanBorder,
  },
  tabButton: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -11,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentCyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    ...DesignTokens.typography.tiny,
    color: DesignTokens.colors.bgPrimary,
  },
  tabLabel: {
    ...DesignTokens.typography.micro,
    marginTop: DesignTokens.spacing.xxs,
  },
  tabLabelActive: {
    color: DesignTokens.colors.accentCyan,
    fontWeight: DesignTokens.typography.weights.bold,
  },
  tabLabelIdle: {
    color: DesignTokens.colors.textSecondary,
    fontWeight: DesignTokens.typography.weights.medium,
  },
});
