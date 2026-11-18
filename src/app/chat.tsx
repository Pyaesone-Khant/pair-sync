import React from 'react';
import { KeyboardAvoidingView, Platform, StatusBar, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DesignTokens } from '@/constants/theme';
import { ChatView, useChatView } from '@/presentation/features/chat';

function ChatScreenContent() {
  const { state } = useChatView();

  if (!state.isPaired) {
    return <ChatView.UnpairedState />;
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}>
        <ChatView.Header />
        <ChatView.Thread />
        <ChatView.Composer />
        <ChatView.ShareLocationSheet />
        <ChatView.LocationActionsModal />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/**
 * End-to-End Encrypted 1-to-1 Direct Messaging Screen.
 * Composes paired and unpaired Chat states via {@link ChatView} compound modules.
 */
export default function ChatScreen() {
  return (
    <ChatView.Provider>
      <ChatScreenContent />
    </ChatView.Provider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
  },
  container: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
  },
});
