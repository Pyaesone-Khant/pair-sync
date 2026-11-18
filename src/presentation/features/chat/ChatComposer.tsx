import React from 'react';
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { useChatComposer, useChatView } from '@/presentation/features/chat/ChatContext';

/**
 * Isolated chat input bar containing the quick GPS location ping button, encrypted
 * message field, and send trigger with platform-adaptive keyboard clearance.
 */
export function ChatComposer() {
  const { state, actions } = useChatView();
  const { inputText, canSend, setInputText, submitMessage } = useChatComposer();

  return (
    <View style={[styles.composerContainer, { paddingBottom: state.composerBottomPadding }]}>
      <TouchableOpacity
        style={styles.pingLocationBtn}
        onPress={actions.openLocationShareSheet}
        activeOpacity={0.75}
        accessibilityLabel="Share live location ping">
        <Ionicons name="location-outline" size={20} color={DesignTokens.colors.accentCyan} />
      </TouchableOpacity>

      <TextInput
        style={styles.textInput}
        placeholder="Type encrypted message..."
        placeholderTextColor={DesignTokens.colors.textMuted}
        value={inputText}
        onChangeText={setInputText}
        multiline={false}
        maxLength={1000}
        returnKeyType="send"
        onSubmitEditing={submitMessage}
      />

      <TouchableOpacity
        style={[styles.sendButton, canSend && styles.sendButtonActive]}
        onPress={submitMessage}
        disabled={!canSend}
        activeOpacity={0.8}
        accessibilityLabel="Send encrypted message">
        <Ionicons
          name="arrow-up"
          size={19}
          color={canSend ? DesignTokens.colors.bgPrimary : DesignTokens.colors.textMuted}
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  composerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: DesignTokens.spacing.lg,
    paddingTop: DesignTokens.spacing.compact,
    backgroundColor: DesignTokens.colors.bgSurface,
    borderTopWidth: 1,
    borderTopColor: DesignTokens.colors.bgElevated,
    gap: DesignTokens.spacing.md,
  },
  pingLocationBtn: {
    width: 40,
    height: 40,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.body,
    borderRadius: DesignTokens.radii.xxl,
    paddingHorizontal: DesignTokens.spacing.xl,
    paddingTop: DesignTokens.spacing.compact,
    paddingBottom: DesignTokens.spacing.compact,
    maxHeight: 100,
    minHeight: 44,
    borderWidth: 1,
    borderColor: DesignTokens.colors.bgElevated,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonActive: {
    backgroundColor: DesignTokens.colors.accentCyan,
    borderColor: DesignTokens.colors.accentCyan,
  },
});
