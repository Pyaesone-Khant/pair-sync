import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { DesignTokens } from '@/constants/theme';

export interface ScreenHeaderProps {
  /** Primary screen title rendered at the top-left of the header bar. */
  title: string;
  /** Optional right-aligned action or status slot (badge, button group, etc.). */
  children?: React.ReactNode;
  /** Optional container style override (e.g., adding a bottom hairline border). */
  style?: StyleProp<ViewStyle>;
}

/**
 * Reusable screen top header primitive using slot-based composition.
 * Ensures uniform typography, horizontal padding, and right-slot alignment across tabs.
 */
export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  children,
  style,
}) => {
  return (
    <View style={[styles.header, style]}>
      <View style={styles.headerTitleRow}>
        <View style={styles.titleContainer}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        </View>
        {children ?? null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: DesignTokens.spacing.xxl,
    paddingTop: DesignTokens.spacing.xl,
    paddingBottom: DesignTokens.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: DesignTokens.colors.bgElevated,
    backgroundColor: DesignTokens.colors.bgPrimary,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleContainer: {
    flex: 1,
    marginRight: DesignTokens.spacing.base,
  },
  title: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.screenTitle,
  },
});
