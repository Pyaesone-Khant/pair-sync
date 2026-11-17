import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Input parameters for calculating responsive bottom clearance above the floating tab bar or OS keyboard.
 */
export interface ComposerClearanceParams {
  platform: string;
  isKeyboardVisible: boolean;
  keyboardHeight: number;
  bottomInset: number;
}

/**
 * Computes composer bottom padding cleanly across iOS (`UITabBar` + keyboard avoiding)
 * and Android (edge-to-edge manual keyboard height compensation).
 */
export function computeComposerBottomPadding({
  platform,
  isKeyboardVisible,
  keyboardHeight,
  bottomInset,
}: ComposerClearanceParams): number {
  if (platform === 'ios') {
    return isKeyboardVisible ? 10 : Math.max(bottomInset + 12, 88);
  }
  return isKeyboardVisible ? keyboardHeight + 8 : Math.max(bottomInset + 84, 92);
}

/**
 * Options for {@link useChatKeyboardClearance}.
 */
export interface UseChatKeyboardClearanceOptions {
  bottomInset: number;
  onKeyboardShow?: () => void;
}

/**
 * Return contract from {@link useChatKeyboardClearance}.
 */
export interface ChatKeyboardClearanceResult {
  isKeyboardVisible: boolean;
  keyboardHeight: number;
  composerBottomPadding: number;
}

/**
 * Subscribes to native keyboard lifecycle events, triggers delayed thread scrolling on open,
 * and exposes platform-adaptive composer bottom padding.
 */
export function useChatKeyboardClearance({
  bottomInset,
  onKeyboardShow,
}: UseChatKeyboardClearanceOptions): ChatKeyboardClearanceResult {
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const onShowRef = useRef(onKeyboardShow);
  onShowRef.current = onKeyboardShow;

  useEffect(() => {
    let scrollTimer: ReturnType<typeof setTimeout> | null = null;

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setIsKeyboardVisible(true);
      if (Platform.OS === 'android') {
        setKeyboardHeight(e.endCoordinates.height);
      }
      if (scrollTimer) {
        clearTimeout(scrollTimer);
      }
      scrollTimer = setTimeout(() => {
        onShowRef.current?.();
      }, 100);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setIsKeyboardVisible(false);
      if (Platform.OS === 'android') {
        setKeyboardHeight(0);
      }
    });

    return () => {
      if (scrollTimer) {
        clearTimeout(scrollTimer);
      }
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const composerBottomPadding = computeComposerBottomPadding({
    platform: Platform.OS,
    isKeyboardVisible,
    keyboardHeight,
    bottomInset,
  });

  return {
    isKeyboardVisible,
    keyboardHeight,
    composerBottomPadding,
  };
}
