import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { Text, TouchableOpacity } from 'react-native';
import { renderComponent } from '@/test-utils/react-test-helpers';
import { ScreenHeader } from '@/presentation/components/ui/ScreenHeader';
import { EmptyStateCard } from '@/presentation/components/ui/EmptyStateCard';

describe('Shared UI Primitives (ScreenHeader & EmptyStateCard)', () => {
  it('renders ScreenHeader title and optional right-slot children', () => {
    const view = renderComponent(
      <ScreenHeader title="Safe Places">
        <TouchableOpacity accessibilityLabel="Add Safe Place" onPress={() => {}}>
          <Text>+</Text>
        </TouchableOpacity>
      </ScreenHeader>
    );

    expect(view.textContent()).toContain('Safe Places');
    expect(view.findByLabel('Add Safe Place')).not.toBeNull();
    view.unmount();
  });

  it('renders EmptyStateCard title, subtitle, and interactive action child', () => {
    const onAction = vi.fn();
    const view = renderComponent(
      <EmptyStateCard
        iconName="chatbubbles-outline"
        title="No Paired Partner"
        subtitle="Pair with your partner using hardware QR.">
        <TouchableOpacity accessibilityLabel="Pair Devices" onPress={onAction}>
          <Text>Pair Devices</Text>
        </TouchableOpacity>
      </EmptyStateCard>
    );

    expect(view.textContent()).toContain('No Paired Partner');
    expect(view.textContent()).toContain('Pair with your partner using hardware QR.');

    const actionBtn = view.findByLabel('Pair Devices');
    expect(actionBtn).not.toBeNull();
    view.press(actionBtn);
    expect(onAction).toHaveBeenCalledTimes(1);

    view.unmount();
  });
});
