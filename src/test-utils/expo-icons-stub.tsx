import React from 'react';

export interface IconProps {
  name: string;
  size?: number;
  color?: string;
}

/**
 * Minimal vector-icon stub for pure Node Vitest component tests.
 */
export const Ionicons: React.FC<IconProps> = ({ name, size, color }) =>
  React.createElement('rn-icon', {
    'data-name': name,
    'data-size': size !== undefined ? String(size) : undefined,
    'data-color': color,
  });
