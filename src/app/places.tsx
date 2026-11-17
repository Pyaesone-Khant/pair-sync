import React from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DesignTokens } from '@/constants/theme';
import { PlacesView } from '@/presentation/features/places';

/**
 * Geofenced Safe Places Management Screen.
 * Composes directory listing, live partner proximity status, and create/edit modal variants.
 */
export default function PlacesScreen() {
  return (
    <PlacesView.Provider>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
        <StatusBar barStyle="light-content" />
        <PlacesView.Directory />
        <PlacesView.EditorModal />
      </SafeAreaView>
    </PlacesView.Provider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
  },
});
