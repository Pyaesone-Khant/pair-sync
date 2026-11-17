import React from 'react';
import { StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { EmptyStateCard } from '@/presentation/components/ui/EmptyStateCard';
import { useChatView } from '@/presentation/features/chat/ChatContext';

/**
 * Explicit Chat route variant rendered when the local device has not completed Partner pairing.
 */
export function UnpairedChatView() {
  const { actions, meta } = useChatView();

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <Text style={styles.title}>Encrypted Chat</Text>
      </View>
      <EmptyStateCard
        iconName="chatbubbles-outline"
        title="No Paired Partner"
        subtitle="Pair with your partner using hardware QR to enable end-to-end encrypted messaging with zero cloud storage."
        style={{ paddingBottom: meta.bottomInset + 80 }}>
        <TouchableOpacity
          testID="chat-unpaired-pair-cta"
          style={styles.pairNowBtn}
          onPress={actions.openPairing}
          activeOpacity={0.85}>
          <Ionicons name="qr-code-outline" size={17} color={DesignTokens.colors.bgPrimary} />
          <Text style={styles.pairNowBtnText}>Pair Devices</Text>
        </TouchableOpacity>
      </EmptyStateCard>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
  },
  header: {
    paddingHorizontal: DesignTokens.spacing.xxl,
    paddingTop: DesignTokens.spacing.lg,
    paddingBottom: DesignTokens.spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: DesignTokens.colors.bgElevated,
    backgroundColor: DesignTokens.colors.bgPrimary,
  },
  title: {
    ...DesignTokens.typography.sectionHeading,
    color: DesignTokens.colors.textPrimary,
    letterSpacing: -0.4,
  },
  pairNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.accentCyan,
    paddingVertical: DesignTokens.spacing.base,
    paddingHorizontal: DesignTokens.spacing.xxl,
    borderRadius: DesignTokens.radii.base,
    marginTop: DesignTokens.spacing.md,
  },
  pairNowBtnText: {
    ...DesignTokens.typography.button,
    color: DesignTokens.colors.bgPrimary,
  },
});
