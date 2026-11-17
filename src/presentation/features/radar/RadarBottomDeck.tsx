import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { DesignTokens } from '@/constants/theme';
import { PartnerStatusCard } from '@/presentation/components/PartnerStatusCard';
import { useRadarView } from '@/presentation/features/radar/RadarContext';
import { UnbondedPromptCard } from '@/presentation/features/radar/UnbondedPromptCard';

/**
 * Floating bottom deck rendering explicit paired ({@link PartnerStatusCard}) vs.
 * unbonded ({@link UnbondedPromptCard}) variants based on active Pair status.
 */
export function RadarBottomDeck() {
  const { state, actions } = useRadarView();

  return (
    <View style={styles.bottomOverlay}>
      {state.activePair ? (
        <PartnerStatusCard
          partnerName={state.partnerDisplayName}
          partnerAvatarUrl={state.partnerAvatarUrl}
          partnerInitials={state.partnerInitials}
          onInitiateCall={actions.initiateAudioCall}
          onOpenChat={actions.openChat}
        />
      ) : (
        <UnbondedPromptCard onPressPair={actions.openPair} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bottomOverlay: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 96 : DesignTokens.spacing.xl,
    left: DesignTokens.spacing.xl,
    right: DesignTokens.spacing.xl,
    gap: DesignTokens.spacing.md,
  },
});
