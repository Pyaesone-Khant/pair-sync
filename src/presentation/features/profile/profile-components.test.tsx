import React from 'react';
import { describe, it, expect } from 'vitest';
import { Text } from 'react-native';
import { renderComponent } from '@/test-utils/react-test-helpers';
import { ProfileHeroCard } from '@/presentation/features/profile/ProfileHeroCard';
import {
  MetricInfoCard,
  MetricInfoDivider,
  MetricInfoRow,
} from '@/presentation/features/profile/MetricInfoCard';

describe('Profile UI Cards (ProfileHeroCard & MetricInfoCard)', () => {
  it('renders user initials, display name, Google badge, and email in ProfileHeroCard', () => {
    const view = renderComponent(
      <ProfileHeroCard
        initials="PS"
        displayName="Pyae Sone"
        email="ps@gmail.com"
      />
    );

    const text = view.textContent();
    expect(text).toContain('PS');
    expect(text).toContain('Pyae Sone');
    expect(text).toContain('Google');
    expect(text).toContain('ps@gmail.com');
    view.unmount();
  });

  it('renders MetricInfoCard rows with plain values and custom child badges', () => {
    const view = renderComponent(
      <MetricInfoCard
        iconName="hardware-chip-outline"
        iconColor="#38BDF8"
        title="Device Pairing">
        <MetricInfoRow label="Total Paired Devices">
          <Text>1 Active Pair</Text>
        </MetricInfoRow>
        <MetricInfoDivider />
        <MetricInfoRow label="Device ID" value="dev-1234" />
      </MetricInfoCard>
    );

    const text = view.textContent();
    expect(text).toContain('Device Pairing');
    expect(text).toContain('Total Paired Devices');
    expect(text).toContain('1 Active Pair');
    expect(text).toContain('Device ID');
    expect(text).toContain('dev-1234');
    view.unmount();
  });
});
