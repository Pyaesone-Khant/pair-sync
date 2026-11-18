import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import type { LocationSharePayload } from '@/domain/messaging/location-share';
import { formatCompactCoordinate } from '@/application/services/location-share-resolver';
import { LocationMiniMapPreview } from '@/presentation/features/chat/LocationMiniMapPreview';

/**
 * Props for {@link LocationMessageCard}.
 */
export interface LocationMessageCardProps {
  messageId: string;
  location: LocationSharePayload;
  isMe: boolean;
  onPress: (location: LocationSharePayload) => void;
  footer: React.ReactNode;
}

/**
 * Interactive mini-map chat content card replacing raw coordinate strings with a map thumbnail,
 * resolved Safe Place / address title, optional user note, and Radar/Maps action affordance.
 */
export const LocationMessageCard = memo(function LocationMessageCard({
  messageId,
  location,
  isMe,
  onPress,
  footer,
}: LocationMessageCardProps) {
  const isSafePlace = Boolean(location.placeId);
  const subtitle = location.subtitle || formatCompactCoordinate(location);

  return (
    <TouchableOpacity
      testID={`chat-location-card-${messageId}`}
      style={[styles.cardContainer, isMe ? styles.myCard : styles.partnerCard]}
      onPress={() => onPress(location)}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`Shared location ${location.title}`}>
      <View style={styles.mapHeaderWrapper}>
        <LocationMiniMapPreview
          latitude={location.latitude}
          longitude={location.longitude}
          iconName={location.placeIcon || (isSafePlace ? 'shield-checkmark' : 'location')}
          height={132}
        />

        <View style={styles.kindBadge}>
          <Ionicons
            name={isSafePlace ? 'shield-checkmark' : 'navigate'}
            size={11}
            color={isSafePlace ? DesignTokens.colors.accentEmerald : DesignTokens.colors.accentCyan}
          />
          <Text style={styles.kindBadgeText}>
            {isSafePlace ? 'Safe Place' : 'Live Location'}
          </Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <Text style={styles.titleText} numberOfLines={1}>
          {location.title}
        </Text>
        <Text
          style={[styles.subtitleText, isMe ? styles.mySubtitleText : styles.partnerSubtitleText]}
          numberOfLines={2}>
          {subtitle}
        </Text>

        {location.note ? (
          <View style={[styles.noteContainer, isMe ? styles.myNoteContainer : styles.partnerNoteContainer]}>
            <Text style={styles.noteText} numberOfLines={3}>
              {location.note}
            </Text>
          </View>
        ) : null}

        <View style={styles.bottomRow}>
          <View style={styles.tapHintRow}>
            <Ionicons
              name="compass-outline"
              size={12}
              color={isMe ? DesignTokens.colors.whiteMuted : DesignTokens.colors.accentCyan}
            />
            <Text style={[styles.tapHintText, isMe ? styles.myTapHintText : styles.partnerTapHintText]}>
              Radar · Maps
            </Text>
          </View>
          {footer}
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  cardContainer: {
    width: 264,
    maxWidth: '82%',
    borderRadius: DesignTokens.radii.xl,
    overflow: 'hidden',
    borderWidth: 1,
  },
  myCard: {
    backgroundColor: DesignTokens.colors.accentBlue,
    borderColor: DesignTokens.colors.cyanBorder,
    borderBottomRightRadius: DesignTokens.radii.xxs,
  },
  partnerCard: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderColor: DesignTokens.colors.borderSubtle,
    borderBottomLeftRadius: DesignTokens.radii.xxs,
  },
  mapHeaderWrapper: {
    position: 'relative',
    borderBottomWidth: 1,
    borderBottomColor: DesignTokens.colors.hairline,
  },
  kindBadge: {
    position: 'absolute',
    top: DesignTokens.spacing.md,
    left: DesignTokens.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    backgroundColor: DesignTokens.colors.overlayDark,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    borderRadius: DesignTokens.radii.full,
    paddingHorizontal: DesignTokens.spacing.md,
    paddingVertical: DesignTokens.spacing.xs,
  },
  kindBadgeText: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.badge,
  },
  cardBody: {
    paddingHorizontal: DesignTokens.spacing.lg,
    paddingTop: DesignTokens.spacing.base,
    paddingBottom: DesignTokens.spacing.compact,
    gap: DesignTokens.spacing.xs,
  },
  titleText: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.bodyLg,
  },
  subtitleText: {
    ...DesignTokens.typography.meta,
    lineHeight: 16,
  },
  mySubtitleText: {
    color: DesignTokens.colors.whiteMuted,
  },
  partnerSubtitleText: {
    color: DesignTokens.colors.textSecondary,
  },
  noteContainer: {
    marginTop: DesignTokens.spacing.xs,
    paddingHorizontal: DesignTokens.spacing.compact,
    paddingVertical: DesignTokens.spacing.sm,
    borderRadius: DesignTokens.radii.md,
  },
  myNoteContainer: {
    backgroundColor: 'rgba(11, 15, 23, 0.25)',
  },
  partnerNoteContainer: {
    backgroundColor: DesignTokens.colors.bgElevated,
  },
  noteText: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.caption,
    lineHeight: 18,
  },
  bottomRow: {
    marginTop: DesignTokens.spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tapHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
  },
  tapHintText: {
    ...DesignTokens.typography.badge,
  },
  myTapHintText: {
    color: DesignTokens.colors.whiteMuted,
  },
  partnerTapHintText: {
    color: DesignTokens.colors.accentCyan,
  },
});
