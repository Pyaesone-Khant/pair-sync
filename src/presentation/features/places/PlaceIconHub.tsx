import React, { memo } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  PLACE_ICONS,
  PLACE_ICON_CATEGORIES,
  PlaceCategory,
  PlaceCategoryIcon,
} from '@/constants/place-icons';
import { DesignTokens } from '@/constants/theme';

/**
 * Props for {@link PlaceIconHub}.
 */
export interface PlaceIconHubProps {
  selectedIcon: string;
  currentIconMetadata: PlaceCategoryIcon;
  selectedCategoryFilter: PlaceCategory;
  filteredIcons: readonly PlaceCategoryIcon[];
  onSelectCategoryFilter: (category: PlaceCategory) => void;
  onSelectIcon: (iconItem: PlaceCategoryIcon) => void;
}

/**
 * Curated Safe Place Icon Hub featuring horizontal category filter chips,
 * live selected badge preview, and scrollable multi-column icon selection grid.
 */
export const PlaceIconHub = memo(function PlaceIconHub({
  selectedIcon,
  currentIconMetadata,
  selectedCategoryFilter,
  filteredIcons,
  onSelectCategoryFilter,
  onSelectIcon,
}: PlaceIconHubProps) {
  return (
    <>
      <View style={styles.iconHubHeaderRow}>
        <Text style={styles.inputLabel}>Icon Hub ({PLACE_ICONS.length} Icons)</Text>
        <View style={styles.selectedIconPreviewPill}>
          <Ionicons
            name={(selectedIcon as keyof typeof Ionicons.glyphMap) || 'location'}
            size={15}
            color={DesignTokens.colors.accentCyan}
          />
          <Text style={styles.selectedIconPreviewText}>{currentIconMetadata.label}</Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryFilterScroll}>
        {PLACE_ICON_CATEGORIES.map((category) => {
          const isActive = selectedCategoryFilter === category;
          return (
            <TouchableOpacity
              key={category}
              style={[
                styles.categoryFilterChip,
                isActive && styles.categoryFilterChipActive,
              ]}
              onPress={() => onSelectCategoryFilter(category)}
              accessibilityLabel={`Filter icons by ${category}`}>
              <Text
                style={[
                  styles.categoryFilterChipText,
                  isActive && styles.categoryFilterChipTextActive,
                ]}>
                {category}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.iconGridContainer}>
        <ScrollView
          nestedScrollEnabled
          style={styles.iconGridScrollView}
          contentContainerStyle={styles.iconGridContent}>
          {filteredIcons.map((iconItem) => {
            const isSelected = selectedIcon === iconItem.name;
            return (
              <TouchableOpacity
                key={iconItem.name}
                style={[
                  styles.iconGridTile,
                  isSelected && styles.iconGridTileSelected,
                ]}
                onPress={() => onSelectIcon(iconItem)}
                accessibilityLabel={`Select ${iconItem.label} icon`}>
                <Ionicons
                  name={iconItem.name as keyof typeof Ionicons.glyphMap}
                  size={20}
                  color={
                    isSelected
                      ? DesignTokens.colors.accentCyan
                      : DesignTokens.colors.textSecondary
                  }
                />
                <Text
                  numberOfLines={1}
                  style={[styles.iconTileLabel, isSelected && styles.iconTileLabelSelected]}>
                  {iconItem.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </>
  );
});

const styles = StyleSheet.create({
  inputLabel: {
    color: DesignTokens.colors.textLabel,
    ...DesignTokens.typography.sectionLabel,
    marginTop: DesignTokens.spacing.compact,
    marginBottom: DesignTokens.spacing.sm,
  },
  iconHubHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: DesignTokens.spacing.compact,
    marginBottom: DesignTokens.spacing.sm,
  },
  selectedIconPreviewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.sm,
    backgroundColor: DesignTokens.colors.cyanTint,
    paddingHorizontal: DesignTokens.spacing.compact,
    paddingVertical: DesignTokens.spacing.xs,
    borderRadius: DesignTokens.radii.base,
    borderWidth: 1,
    borderColor: DesignTokens.colors.cyanBorder,
  },
  selectedIconPreviewText: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.badge,
  },
  categoryFilterScroll: {
    gap: DesignTokens.spacing.md,
    paddingVertical: DesignTokens.spacing.xs,
    marginBottom: DesignTokens.spacing.compact,
  },
  categoryFilterChip: {
    paddingHorizontal: DesignTokens.spacing.base,
    paddingVertical: DesignTokens.spacing.sm,
    borderRadius: DesignTokens.radii.card,
    backgroundColor: DesignTokens.colors.bgPrimary,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
  },
  categoryFilterChipActive: {
    backgroundColor: DesignTokens.colors.bgElevated,
    borderColor: DesignTokens.colors.accentCyan,
  },
  categoryFilterChipText: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.meta,
  },
  categoryFilterChipTextActive: {
    color: DesignTokens.colors.accentCyan,
    fontWeight: DesignTokens.typography.weights.bold,
  },
  iconGridContainer: {
    height: 180,
    backgroundColor: DesignTokens.colors.bgPrimary,
    borderRadius: DesignTokens.radii.lg,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    overflow: 'hidden',
  },
  iconGridScrollView: {
    flex: 1,
  },
  iconGridContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: DesignTokens.spacing.md,
    gap: DesignTokens.spacing.md,
    justifyContent: 'flex-start',
  },
  iconGridTile: {
    width: '23%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: DesignTokens.spacing.compact,
    paddingHorizontal: DesignTokens.spacing.xs,
    borderRadius: DesignTokens.radii.md,
    backgroundColor: DesignTokens.colors.bgCard,
    borderWidth: 1,
    borderColor: DesignTokens.colors.bgElevated,
  },
  iconGridTileSelected: {
    backgroundColor: DesignTokens.colors.cyanTintMedium,
    borderColor: DesignTokens.colors.accentCyan,
  },
  iconTileLabel: {
    ...DesignTokens.typography.micro,
    fontWeight: DesignTokens.typography.weights.regular,
    color: DesignTokens.colors.textMuted,
    marginTop: DesignTokens.spacing.xs,
    textAlign: 'center',
  },
  iconTileLabelSelected: {
    color: DesignTokens.colors.accentCyan,
    fontWeight: DesignTokens.typography.weights.semibold,
  },
});
