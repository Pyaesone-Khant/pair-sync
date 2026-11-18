import React from 'react';

type GenericProps = Record<string, unknown> & {
  children?: React.ReactNode;
  testID?: string;
  accessibilityLabel?: string;
  onPress?: () => void;
};

function createHostStub(tagName: string) {
  const Component: React.FC<GenericProps> = ({
    children,
    testID,
    accessibilityLabel,
    onPress,
    ...rest
  }) => {
    const domProps: Record<string, unknown> = {};
    if (testID !== undefined) domProps['data-testid'] = testID;
    if (accessibilityLabel !== undefined) domProps['aria-label'] = accessibilityLabel;
    if (typeof onPress === 'function') domProps.onClick = onPress;
    if (typeof rest.onChangeText === 'function') domProps.onChange = rest.onChangeText;
    if (typeof rest.disabled === 'boolean') domProps['data-disabled'] = String(rest.disabled);
    if (typeof rest.color === 'string') domProps['data-color'] = rest.color;
    if (typeof rest.size === 'string' || typeof rest.size === 'number') {
      domProps['data-size'] = String(rest.size);
    }
    if (typeof rest.value === 'string') domProps['data-value'] = rest.value;
    if (typeof rest.placeholder === 'string') domProps['data-placeholder'] = rest.placeholder;

    return React.createElement(tagName, domProps, children);
  };
  Component.displayName = tagName;
  return Component;
}

export const View = createHostStub('rn-view');
export const Text = createHostStub('rn-text');
export const TouchableOpacity = createHostStub('rn-touchable');
export const Pressable = createHostStub('rn-pressable');
export const ScrollView = createHostStub('rn-scroll-view');
export const KeyboardAvoidingView = createHostStub('rn-keyboard-avoiding-view');
export const TextInput = createHostStub('rn-text-input');
export const ActivityIndicator = createHostStub('rn-activity-indicator');
export const RefreshControl = createHostStub('rn-refresh-control');
export const Modal = ({ visible, children }: { visible?: boolean; children?: React.ReactNode }) =>
  visible ? React.createElement('rn-modal', null, children) : null;
export const StatusBar = () => null;

export const FlatList = <T,>({
  data,
  renderItem,
  ListHeaderComponent,
  ListEmptyComponent,
  stickyHeaderIndices,
}: {
  data?: T[];
  renderItem: (info: { item: T; index: number }) => React.ReactNode;
  ListHeaderComponent?: React.ReactNode | React.ComponentType;
  ListEmptyComponent?: React.ReactNode;
  stickyHeaderIndices?: number[];
}) => {
  const headerNode =
    typeof ListHeaderComponent === 'function'
      ? React.createElement(ListHeaderComponent)
      : (ListHeaderComponent ?? null);

  const listProps = stickyHeaderIndices
    ? { 'data-sticky-indices': stickyHeaderIndices.join(',') }
    : null;

  if (!data || data.length === 0) {
    return React.createElement('rn-flat-list', listProps, headerNode, ListEmptyComponent ?? null);
  }
  return React.createElement(
    'rn-flat-list',
    listProps,
    headerNode,
    data.map((item, index) => renderItem({ item, index }))
  );
};

export const StyleSheet = {
  create: <T extends Record<string, unknown>>(styles: T): T => styles,
  absoluteFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  absoluteFillObject: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  hairlineWidth: 1,
};

export const Platform = {
  OS: 'ios',
  select: <T,>(options: { ios?: T; android?: T; default?: T }): T | undefined =>
    options.ios ?? options.default,
};

export const Dimensions = {
  get: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
};

export const Alert = {
  alert: () => {},
};

export const Vibration = {
  vibrate: () => {},
  cancel: () => {},
};

export const Keyboard = {
  addListener: () => ({ remove: () => {} }),
  dismiss: () => {},
};

export const Share = {
  share: async () => ({ action: 'sharedAction' }),
};

export const Linking = {
  canOpenURL: async () => true,
  openURL: async () => undefined,
};
