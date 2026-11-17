import React from 'react';

/**
 * Minimal safe-area-context stub for pure Node Vitest component tests.
 */
export const SafeAreaView: React.FC<{ children?: React.ReactNode }> = ({ children }) =>
  React.createElement('rn-safe-area-view', null, children);

export const SafeAreaProvider: React.FC<{ children?: React.ReactNode }> = ({ children }) =>
  React.createElement('rn-safe-area-provider', null, children);

export function useSafeAreaInsets() {
  return { top: 0, right: 0, bottom: 0, left: 0 };
}
