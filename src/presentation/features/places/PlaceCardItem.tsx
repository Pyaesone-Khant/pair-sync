import React, { memo, useCallback } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { SafePlace } from '@/presentation/features/places/place-view-model';

/**
 * Props for {@link PlaceCardItem}.
 */
export interface PlaceCardItemProps {
  place: SafePlace;
  onEdit: (place: SafePlace) => void;
  onDelete: (id: string, name: string) => void;
}

/**
 * Memoized Safe Place card displaying perimeter radius, live partner proximity status,
 * coordinates, and edit/delete triggers.
 */
export const PlaceCardItem = memo(function PlaceCardItem({
  place,
  onEdit,
  onDelete,
}: PlaceCardItemProps) {
  const handleEdit = useCallback(() => {
    onEdit(place);
  }, [onEdit, place]);

  const handleDelete = useCallback(() => {
    onDelete(place.id, place.name);
  }, [onDelete, place.id, place.name]);

  const categoryLabel =
    place.category.charAt(0).toUpperCase() + place.category.slice(1);

  return (
    <View style={styles.placeCard}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          <View
            style={[
              styles.iconCircle,
              place.partnerPresent ? styles.iconCircleActive : styles.iconCircleInactive,
            ]}>
            <Ionicons
              name={(place.icon as keyof typeof Ionicons.glyphMap) || 'location'}
              size={20}
              color={
                place.partnerPresent
                  ? DesignTokens.colors.accentEmerald
                  : DesignTokens.colors.accentCyan
              }
            />
          </View>

          <View style={styles.nameAndCategoryCol}>
            <Text style={styles.placeName}>{place.name}</Text>
            <View style={styles.geofenceChipRow}>
              <Ionicons name="radio-outline" size={12} color={DesignTokens.colors.accentCyan} />
              <Text style={styles.radiusChipText}>{place.radiusMeters}m perimeter</Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.presenceBadge,
            place.partnerPresent ? styles.presenceBadgeActive : styles.presenceBadgeInactive,
          ]}>
          <Ionicons
            name={place.partnerPresent ? 'radio' : 'radio-outline'}
            size={11}
            color={
              place.partnerPresent
                ? DesignTokens.colors.accentEmerald
                : DesignTokens.colors.textMuted
            }
          />
          <Text
            style={[
              styles.presenceBadgeText,
              place.partnerPresent
                ? styles.presenceBadgeTextActive
                : styles.presenceBadgeTextInactive,
            ]}>
            {place.partnerPresent ? 'Partner Inside' : 'Outside'}
          </Text>
        </View>
      </View>

      <View style={styles.cardMetaRow}>
        <View style={styles.eventInfoRow}>
          <Ionicons name="pricetag-outline" size={12} color={DesignTokens.colors.textMuted} />
          <Text style={styles.categoryBadgeText}>{categoryLabel}</Text>
        </View>
        <View style={styles.coordInfoRow}>
          <Ionicons name="compass-outline" size={12} color={DesignTokens.colors.textMuted} />
          <Text style={styles.coordText}>
            {place.latitude.toFixed(4)}°, {place.longitude.toFixed(4)}°
          </Text>
        </View>
      </View>

      <View style={styles.cardDivider} />

      <View style={styles.cardFooter}>
        <View style={styles.cardFooterLeft}>
          <Ionicons
            name={place.partnerPresent ? 'checkmark-circle' : 'time-outline'}
            size={14}
            color={
              place.partnerPresent
                ? DesignTokens.colors.accentEmerald
                : DesignTokens.colors.textMuted
            }
          />
          <Text style={styles.lastEventText}>{place.lastEvent}</Text>
        </View>

        <View style={styles.cardActionGroup}>
          <TouchableOpacity
            style={styles.actionIconBtn}
            onPress={handleEdit}
            accessibilityLabel={`Edit ${place.name}`}>
            <Ionicons name="pencil-sharp" size={15} color={DesignTokens.colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionIconBtn, styles.deleteIconBtn]}
            onPress={handleDelete}
            accessibilityLabel={`Delete ${place.name}`}>
            <Ionicons name="trash-outline" size={15} color={DesignTokens.colors.accentRose} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  placeCard: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.xl,
    padding: DesignTokens.spacing.xl,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.base,
    flex: 1,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: DesignTokens.radii.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconCircleActive: {
    backgroundColor: DesignTokens.colors.emeraldTintMedium,
    borderWidth: 1.5,
    borderColor: DesignTokens.colors.accentEmerald,
  },
  iconCircleInactive: {
    backgroundColor: DesignTokens.colors.cyanTintSubtle,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
  },
  nameAndCategoryCol: {
    flex: 1,
  },
  placeName: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.cardTitle,
  },
  geofenceChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    marginTop: DesignTokens.spacing.xxs,
  },
  radiusChipText: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.meta,
  },
  presenceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    paddingHorizontal: DesignTokens.spacing.compact,
    paddingVertical: DesignTokens.spacing.xs,
    borderRadius: DesignTokens.radii.base,
    borderWidth: 1,
  },
  presenceBadgeActive: {
    backgroundColor: DesignTokens.colors.emeraldTintMedium,
    borderColor: DesignTokens.colors.accentEmerald,
  },
  presenceBadgeInactive: {
    backgroundColor: DesignTokens.colors.bgElevated,
    borderColor: DesignTokens.colors.borderFocus,
  },
  presenceBadgeText: {
    ...DesignTokens.typography.badge,
  },
  presenceBadgeTextActive: {
    color: DesignTokens.colors.accentEmerald,
  },
  presenceBadgeTextInactive: {
    color: DesignTokens.colors.textSecondary,
  },
  cardMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: DesignTokens.spacing.base,
  },
  eventInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
  },
  categoryBadgeText: {
    color: DesignTokens.colors.textMuted,
    ...DesignTokens.typography.badge,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  lastEventText: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.screenSubtitle,
  },
  coordInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
  },
  coordText: {
    color: DesignTokens.colors.textMuted,
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.regular,
    fontVariant: ['tabular-nums'],
  },
  cardDivider: {
    height: 1,
    backgroundColor: DesignTokens.colors.hairline,
    marginVertical: DesignTokens.spacing.base,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardFooterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.sm,
    flex: 1,
  },
  cardActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
  },
  actionIconBtn: {
    width: 36,
    height: 36,
    borderRadius: DesignTokens.radii.md,
    backgroundColor: DesignTokens.colors.bgElevated,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
  },
  deleteIconBtn: {
    backgroundColor: DesignTokens.colors.roseTintSubtle,
    borderColor: DesignTokens.colors.roseBorder,
  },
});
