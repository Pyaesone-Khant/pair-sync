import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DesignTokens } from '@/constants/theme';
import { PairingCeremony, usePairingCeremony } from '@/presentation/features/pairing';

function PairingScreenContent() {
  const { state } = usePairingCeremony();

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <View style={styles.container}>
        <PairingCeremony.Header />
        <PairingCeremony.TabSwitcher />
        {state.activeTab === 'myCode' ? (
          <PairingCeremony.MyCodeView />
        ) : (
          <PairingCeremony.ScannerView />
        )}
      </View>
    </SafeAreaView>
  );
}

/**
 * Cryptographic Out-of-Band QR Pairing Ceremony Screen.
 * Composes local QR presentation and camera/remote scanner variants via {@link PairingCeremony}.
 */
export default function PairingScreen() {
  return (
    <PairingCeremony.Provider>
      <PairingScreenContent />
    </PairingCeremony.Provider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
  },
  container: {
    flex: 1,
  },
});
