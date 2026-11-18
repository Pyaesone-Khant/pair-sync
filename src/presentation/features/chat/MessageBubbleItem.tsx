import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import type { LocationSharePayload } from '@/domain/messaging/location-share';
import { ChatMessageItem, MessageDeliveryStatus } from '@/presentation/stores/chat-store';
import { LocationMessageCard } from '@/presentation/features/chat/LocationMessageCard';

interface DeliveryTickSpec {
  icon: keyof typeof Ionicons.glyphMap;
  size: number;
  color: string;
}

const DELIVERY_STATUS_TICKS: Record<MessageDeliveryStatus, DeliveryTickSpec> = {
  pending: { icon: 'time-outline', size: 11, color: DesignTokens.colors.whiteMuted },
  sent: { icon: 'checkmark', size: 13, color: DesignTokens.colors.whiteMuted },
  delivered: { icon: 'checkmark-done', size: 14, color: DesignTokens.colors.whiteMuted },
  read: { icon: 'checkmark-done', size: 14, color: DesignTokens.colors.accentCyan },
};

/**
 * Props for {@link MessageBubbleItem}.
 */
export interface MessageBubbleItemProps {
  item: ChatMessageItem;
  onLocationPress?: (location: LocationSharePayload) => void;
}

/**
 * Memoized chat message bubble displaying message copy or an interactive mini-map location card,
 * alongside timestamp, encryption lock badge, and outgoing delivery/read receipt indicators.
 */
export const MessageBubbleItem = memo(function MessageBubbleItem({
  item,
  onLocationPress,
}: MessageBubbleItemProps) {
  const isMe = item.sender === 'me';
  const tickSpec = DELIVERY_STATUS_TICKS[item.deliveryStatus];

  const footer = (
    <View style={[styles.messageFooter, item.location && styles.cardFooter]}>
      <Text
        style={[
          styles.timestampText,
          isMe ? styles.myTimestampText : styles.partnerTimestampText,
        ]}>
        {item.timestamp}
      </Text>
      {item.isEncrypted ? (
        <Ionicons
          name="lock-closed"
          size={10}
          color={isMe ? DesignTokens.colors.whiteMuted : DesignTokens.colors.textMuted}
        />
      ) : null}
      {isMe && tickSpec ? (
        <View style={styles.statusTickWrapper}>
          <Ionicons name={tickSpec.icon} size={tickSpec.size} color={tickSpec.color} />
        </View>
      ) : null}
    </View>
  );

  return (
    <View
      style={[
        styles.messageBubbleWrapper,
        isMe ? styles.myMessageWrapper : styles.partnerMessageWrapper,
      ]}>
      {item.location ? (
        <LocationMessageCard
          messageId={item.id}
          location={item.location}
          isMe={isMe}
          onPress={(location) => onLocationPress?.(location)}
          footer={footer}
        />
      ) : (
        <View
          style={[
            styles.messageBubble,
            isMe ? styles.myMessageBubble : styles.partnerMessageBubble,
          ]}>
          <Text style={styles.messageText}>{item.text}</Text>
          {footer}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  messageBubbleWrapper: {
    width: '100%',
    flexDirection: 'row',
  },
  myMessageWrapper: {
    justifyContent: 'flex-end',
  },
  partnerMessageWrapper: {
    justifyContent: 'flex-start',
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: DesignTokens.spacing.xl,
    paddingTop: DesignTokens.spacing.compact,
    paddingBottom: DesignTokens.spacing.md,
    borderRadius: DesignTokens.radii.xl,
  },
  myMessageBubble: {
    backgroundColor: DesignTokens.colors.accentBlue,
    borderWidth: 1,
    borderColor: DesignTokens.colors.cyanBorder,
    borderBottomRightRadius: DesignTokens.radii.xxs,
  },
  partnerMessageBubble: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    borderBottomLeftRadius: DesignTokens.radii.xxs,
  },
  messageText: {
    ...DesignTokens.typography.body,
    color: DesignTokens.colors.textPrimary,
    lineHeight: 21,
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: DesignTokens.spacing.xs,
    marginTop: DesignTokens.spacing.xs,
  },
  cardFooter: {
    marginTop: 0,
  },
  timestampText: {
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.medium,
  },
  myTimestampText: {
    color: DesignTokens.colors.whiteMuted,
  },
  partnerTimestampText: {
    color: DesignTokens.colors.textMuted,
  },
  statusTickWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: DesignTokens.spacing.xxs,
  },
});
