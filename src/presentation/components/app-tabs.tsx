import { NativeTabs } from 'expo-router/native-tabs';

import { DesignTokens } from '@/constants/theme';
import { useChatStore } from '@/presentation/stores/chat-store';

export default function AppTabs() {
  const unreadCount = useChatStore((state) => state.unreadCount);

  return (
    <NativeTabs
      backgroundColor={DesignTokens.colors.bgPrimary}
      indicatorColor={DesignTokens.colors.bgElevated}
      labelStyle={{ selected: { color: DesignTokens.colors.accentCyan } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Radar</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'location.north', selected: 'location.north.fill' }}
          md={{ default: 'explore', selected: 'explore' }}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="places">
        <NativeTabs.Trigger.Label>Places</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'shield', selected: 'shield.fill' }}
          md={{ default: 'shield', selected: 'shield' }}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="chat">
        <NativeTabs.Trigger.Label>Chat</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'bubble.left', selected: 'bubble.left.fill' }}
          md={{ default: 'chat_bubble', selected: 'chat_bubble' }}
        />
        {unreadCount > 0 ? (
          <NativeTabs.Trigger.Badge selectedBackgroundColor={DesignTokens.colors.accentCyan}>
            {unreadCount > 99 ? '99+' : String(unreadCount)}
          </NativeTabs.Trigger.Badge>
        ) : null}
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="pair">
        <NativeTabs.Trigger.Label>Pairing</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'qrcode', selected: 'qrcode' }}
          md={{ default: 'qr_code', selected: 'qr_code' }}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
          md={{ default: 'person', selected: 'person' }}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="pinpoint" hidden />
      <NativeTabs.Trigger name="auth/callback" hidden />
    </NativeTabs>
  );
}
