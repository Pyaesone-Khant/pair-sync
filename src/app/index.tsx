import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { DesignTokens } from '@/constants/theme';
import { RadarView } from '@/presentation/features/radar';

/**
 * Primary live Radar map screen composing telemetry sync, geofence rings,
 * floating HUD controls, and explicit paired/unbonded bottom decks.
 */
export default function RadarScreen() {
  return (
    <RadarView.Provider>
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <RadarView.Canvas />
        <RadarView.Hud />
        <RadarView.BottomDeck />
      </View>
    </RadarView.Provider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
  },
});
