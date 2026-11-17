import { act } from 'react';
import { Keyboard } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@/test-utils/react-test-helpers';
import {
  computeComposerBottomPadding,
  useChatKeyboardClearance,
} from '@/presentation/features/chat/useChatKeyboardClearance';

describe('computeComposerBottomPadding', () => {
  it('computes responsive bottom clearance for iOS and Android keyboard states', () => {
    expect(
      computeComposerBottomPadding({
        platform: 'ios',
        isKeyboardVisible: false,
        keyboardHeight: 0,
        bottomInset: 34,
      })
    ).toBe(88);

    expect(
      computeComposerBottomPadding({
        platform: 'ios',
        isKeyboardVisible: false,
        keyboardHeight: 0,
        bottomInset: 90,
      })
    ).toBe(102);

    expect(
      computeComposerBottomPadding({
        platform: 'ios',
        isKeyboardVisible: true,
        keyboardHeight: 300,
        bottomInset: 34,
      })
    ).toBe(10);

    expect(
      computeComposerBottomPadding({
        platform: 'android',
        isKeyboardVisible: false,
        keyboardHeight: 0,
        bottomInset: 0,
      })
    ).toBe(92);

    expect(
      computeComposerBottomPadding({
        platform: 'android',
        isKeyboardVisible: false,
        keyboardHeight: 0,
        bottomInset: 24,
      })
    ).toBe(108);

    expect(
      computeComposerBottomPadding({
        platform: 'android',
        isKeyboardVisible: true,
        keyboardHeight: 310,
        bottomInset: 0,
      })
    ).toBe(318);
  });
});

describe('useChatKeyboardClearance', () => {
  let unmountHook: (() => void) | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    unmountHook = null;
  });

  afterEach(() => {
    unmountHook?.();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('tracks keyboard visibility events, triggers delayed scroll, and cleans up listeners', () => {
    const handlers: Record<string, (e?: { endCoordinates: { height: number } }) => void> = {};
    const removeShow = vi.fn();
    const removeHide = vi.fn();

    vi.spyOn(Keyboard, 'addListener').mockImplementation((event, cb) => {
      handlers[event as string] = cb as (e?: { endCoordinates: { height: number } }) => void;
      return {
        remove: String(event).includes('Show') ? removeShow : removeHide,
      } as ReturnType<typeof Keyboard.addListener>;
    });

    const onKeyboardShow = vi.fn();
    const hook = renderHook(
      (props: { bottomInset: number }) =>
        useChatKeyboardClearance({ bottomInset: props.bottomInset, onKeyboardShow }),
      { bottomInset: 34 }
    );
    unmountHook = hook.unmount;

    expect(hook.result.current.isKeyboardVisible).toBe(false);
    expect(hook.result.current.composerBottomPadding).toBe(88);

    act(() => {
      handlers.keyboardWillShow?.({ endCoordinates: { height: 290 } });
    });

    expect(hook.result.current.isKeyboardVisible).toBe(true);
    expect(hook.result.current.composerBottomPadding).toBe(10);

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(onKeyboardShow).toHaveBeenCalledTimes(1);

    act(() => {
      handlers.keyboardWillHide?.();
    });
    expect(hook.result.current.isKeyboardVisible).toBe(false);
    expect(hook.result.current.composerBottomPadding).toBe(88);

    hook.unmount();
    unmountHook = null;
    expect(removeShow).toHaveBeenCalledTimes(1);
    expect(removeHide).toHaveBeenCalledTimes(1);
  });
});
