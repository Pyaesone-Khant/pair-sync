import React, { memo, useCallback } from 'react';
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { ChatMessageItem } from '@/presentation/stores/chat-store';
import { useChatView } from '@/presentation/features/chat/ChatContext';
import { MessageBubbleItem } from '@/presentation/features/chat/MessageBubbleItem';

/**
 * Empty state shown inside a newly paired Chat thread prior to exchanging messages.
 */
export function EmptyThreadView() {
  return (
    <View style={styles.emptyThreadContainer}>
      <View style={styles.emptyShieldBadge}>
        <Ionicons
          name="shield-checkmark"
          size={26}
          color={DesignTokens.colors.accentEmerald}
        />
      </View>
      <Text style={styles.emptyThreadTitle}>Zero-Knowledge Direct Link</Text>
      <Text style={styles.emptyThreadSubtitle}>
        Messages are encrypted on-device with your partner&apos;s 256-bit public key. Nothing is
        stored on any cloud server.
      </Text>
    </View>
  );
}

const keyExtractor = (item: ChatMessageItem): string => item.id;

/**
 * Scrollable message timeline bound to memoized {@link MessageBubbleItem} rows and
 * empty E2EE security placeholder.
 */
export const ChatThread = memo(function ChatThread() {
  const { state, actions, meta } = useChatView();

  const renderMessage = useCallback(
    ({ item }: { item: ChatMessageItem }) => (
      <MessageBubbleItem item={item} onLocationPress={actions.openLocationCardActions} />
    ),
    [actions.openLocationCardActions]
  );

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
      actions.handleThreadScroll({
        contentOffsetY: contentOffset.y,
        layoutHeight: layoutMeasurement.height,
        contentHeight: contentSize.height,
      });
    },
    [actions.handleThreadScroll]
  );

  return (
    <FlatList
      ref={meta.flatListRef}
      data={state.messages}
      keyExtractor={keyExtractor}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      contentContainerStyle={styles.messageList}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={handleScroll}
      onScrollBeginDrag={actions.handleThreadScrollBeginDrag}
      onContentSizeChange={actions.handleThreadContentSizeChange}
      ListEmptyComponent={<EmptyThreadView />}
      renderItem={renderMessage}
    />
  );
});

const styles = StyleSheet.create({
  messageList: {
    paddingHorizontal: DesignTokens.spacing.xl,
    paddingTop: DesignTokens.spacing.xl,
    paddingBottom: DesignTokens.spacing.xl,
    gap: DesignTokens.spacing.base,
    flexGrow: 1,
  },
  emptyThreadContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: DesignTokens.spacing.empty,
    paddingHorizontal: DesignTokens.spacing.xxxl,
    gap: DesignTokens.spacing.base,
  },
  emptyShieldBadge: {
    width: 52,
    height: 52,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.emeraldTint,
    borderWidth: 1,
    borderColor: DesignTokens.colors.emeraldBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyThreadTitle: {
    ...DesignTokens.typography.bodyLg,
    color: DesignTokens.colors.textPrimary,
    letterSpacing: -0.2,
  },
  emptyThreadSubtitle: {
    ...DesignTokens.typography.caption,
    fontWeight: DesignTokens.typography.weights.regular,
    color: DesignTokens.colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 280,
  },
});
