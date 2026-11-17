import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { ScreenHeader } from '@/presentation/components/ui/ScreenHeader';
import { useChatView } from '@/presentation/features/chat/ChatContext';

const CALL_BUTTON_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

/**
 * Paired Chat navigation header displaying the canonical "Chat" ScreenHeader
 * followed by a compact partner identity and quick voice/video WebRTC call bar.
 */
export const ChatHeader = memo(function ChatHeader() {
  const { state, actions } = useChatView();

  const quickActions: Array<{
    id: string;
    icon: keyof typeof Ionicons.glyphMap;
    size: number;
    color: string;
    label: string;
    onPress: () => void;
  }> = [
    {
      id: 'voice-call',
      icon: 'call',
      size: 17,
      color: DesignTokens.colors.accentEmerald,
      label: 'Start voice call',
      onPress: actions.initiateVoiceCall,
    },
    {
      id: 'video-call',
      icon: 'videocam',
      size: 18,
      color: DesignTokens.colors.accentCyan,
      label: 'Start video call',
      onPress: actions.initiateVideoCall,
    },
  ];

  return (
    <>
      <ScreenHeader title="Chat">
        <View style={styles.encryptionPill}>
          <Ionicons name="lock-closed" size={11} color={DesignTokens.colors.accentEmerald} />
          <Text style={styles.encryptionBadgeText}>E2EE Secured</Text>
        </View>
      </ScreenHeader>

      <View style={styles.partnerBar}>
        <View style={styles.partnerHeaderInfo}>
          <View style={styles.partnerAvatarContainer}>
            <View style={styles.partnerAvatarCircle}>
              {state.partnerAvatarUrl ? (
                <Image
                  source={{ uri: state.partnerAvatarUrl }}
                  style={styles.partnerAvatarImage}
                  contentFit="cover"
                  transition={200}
                />
              ) : (
                <Text style={styles.partnerAvatarText}>{state.partnerInitials}</Text>
              )}
            </View>
            <View style={styles.onlineDot} />
          </View>
          <View style={styles.titleContainer}>
            <Text style={styles.partnerName} numberOfLines={1}>
              {state.partnerDisplayName}
            </Text>
          </View>
        </View>

        <View style={styles.headerActionGroup}>
          {quickActions.map((action) => (
            <TouchableOpacity
              key={action.id}
              style={styles.headerActionBtn}
              hitSlop={CALL_BUTTON_HIT_SLOP}
              onPress={action.onPress}
              accessibilityLabel={action.label}>
              <Ionicons name={action.icon} size={action.size} color={action.color} />
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </>
  );
});

const styles = StyleSheet.create({
  encryptionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    backgroundColor: DesignTokens.colors.emeraldTint,
    paddingVertical: DesignTokens.spacing.xs,
    paddingHorizontal: DesignTokens.spacing.md,
    borderRadius: DesignTokens.radii.full,
    borderWidth: 1,
    borderColor: DesignTokens.colors.emeraldBorder,
  },
  encryptionBadgeText: {
    ...DesignTokens.typography.badge,
    color: DesignTokens.colors.accentEmerald,
    letterSpacing: 0.2,
  },
  partnerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: DesignTokens.spacing.xxl,
    paddingVertical: DesignTokens.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: DesignTokens.colors.bgElevated,
    backgroundColor: DesignTokens.colors.bgSurface,
  },
  partnerHeaderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.base,
    flex: 1,
  },
  partnerAvatarContainer: {
    width: 36,
    height: 36,
    position: 'relative',
  },
  partnerAvatarCircle: {
    width: 36,
    height: 36,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1.5,
    borderColor: DesignTokens.colors.accentCyan,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  partnerAvatarImage: {
    width: '100%',
    height: '100%',
  },
  partnerAvatarText: {
    ...DesignTokens.typography.label,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.textPrimary,
  },
  onlineDot: {
    width: 10,
    height: 10,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentEmerald,
    position: 'absolute',
    bottom: -1,
    right: -1,
    borderWidth: 2,
    borderColor: DesignTokens.colors.bgSurface,
    zIndex: 2,
  },
  titleContainer: {
    flex: 1,
  },
  partnerName: {
    ...DesignTokens.typography.bodyLg,
    color: DesignTokens.colors.textPrimary,
    letterSpacing: -0.2,
  },
  headerActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
  },
  headerActionBtn: {
    width: 36,
    height: 36,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgCard,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
