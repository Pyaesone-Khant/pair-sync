import React, { useState, useEffect } from 'react';
import { describe, it, expect } from 'vitest';
import { View, Text, TouchableOpacity } from 'react-native';
import { renderComponent, renderHook } from '@/test-utils/react-test-helpers';

function SampleCounter({ initial = 0 }: { initial?: number }) {
  const [count, setCount] = useState(initial);
  return (
    <View testID="counter-box">
      <Text testID="counter-value">{`Count:${count}`}</Text>
      <TouchableOpacity
        accessibilityLabel="Increment"
        onPress={() => setCount((c) => c + 1)}>
        <Text>+</Text>
      </TouchableOpacity>
    </View>
  );
}

describe('react-test-helpers (Vitest UI & Hook harness)', () => {
  it('renders React Native primitives and updates state on press', () => {
    const view = renderComponent(<SampleCounter initial={2} />);
    expect(view.textContent()).toContain('Count:2');

    const btn = view.findByLabel('Increment');
    expect(btn).not.toBeNull();
    view.press(btn);

    expect(view.textContent()).toContain('Count:3');
    view.unmount();
  });

  it('executes hook effects and supports rerender', () => {
    const hook = renderHook(
      ({ step }: { step: number }) => {
        const [total, setTotal] = useState(0);
        useEffect(() => {
          setTotal(step * 10);
        }, [step]);
        return total;
      },
      { step: 1 }
    );

    expect(hook.result.current).toBe(10);
    hook.rerender({ step: 3 });
    expect(hook.result.current).toBe(30);
    hook.unmount();
  });
});
