import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderComponent } from '@/test-utils/react-test-helpers';
import { PLACE_ICONS } from '@/constants/place-icons';
import { PlaceIconHub } from '@/presentation/features/places/PlaceIconHub';
import { PlaceRadiusSelector } from '@/presentation/features/places/PlaceRadiusSelector';

describe('PlaceIconHub & PlaceRadiusSelector', () => {
  it('renders curated categories, active icon preview, and dispatches selection callbacks', () => {
    const onSelectCategoryFilter = vi.fn();
    const onSelectIcon = vi.fn();
    const workIcons = PLACE_ICONS.filter((item) => item.category === 'Work');

    const view = renderComponent(
      <PlaceIconHub
        selectedIcon="briefcase"
        currentIconMetadata={{ name: 'briefcase', label: 'Office / HQ', category: 'Work' }}
        selectedCategoryFilter="Work"
        filteredIcons={workIcons}
        onSelectCategoryFilter={onSelectCategoryFilter}
        onSelectIcon={onSelectIcon}
      />
    );

    expect(view.textContent()).toContain(`Icon Hub (${PLACE_ICONS.length} Icons)`);
    expect(view.textContent()).toContain('Office / HQ');

    const healthChip = view.findByLabel('Filter icons by Health');
    expect(healthChip).not.toBeNull();
    view.press(healthChip);
    expect(onSelectCategoryFilter).toHaveBeenCalledWith('Health');

    const laptopTile = view.findByLabel('Select Co-working icon');
    expect(laptopTile).not.toBeNull();
    view.press(laptopTile);
    expect(onSelectIcon).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'laptop', category: 'Work' })
    );

    view.unmount();
  });

  it('renders geofence radius presets and dispatches selected preset', () => {
    const onSelectRadius = vi.fn();

    const view = renderComponent(
      <PlaceRadiusSelector radiusMeters={150} onSelectRadius={onSelectRadius} />
    );

    expect(view.textContent()).toContain('Geofence Radius (150m)');
    const btn250 = view.findByLabel('Set radius 250m');
    expect(btn250).not.toBeNull();
    view.press(btn250);
    expect(onSelectRadius).toHaveBeenCalledWith(250);

    view.unmount();
  });
});
