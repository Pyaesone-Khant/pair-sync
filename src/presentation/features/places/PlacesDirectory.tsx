import React, { useCallback, useMemo } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { ScreenHeader } from '@/presentation/components/ui/ScreenHeader';
import { EmptyPlacesView } from '@/presentation/features/places/EmptyPlacesView';
import { PlaceCardItem } from '@/presentation/features/places/PlaceCardItem';
import { SafePlace } from '@/presentation/features/places/place-view-model';
import { usePlacesView } from '@/presentation/features/places/PlacesContext';

const keyExtractor = (item: SafePlace): string => item.id;

/**
 * Displays the Safe Places header, sticky dashed ListHeaderComponent creation card
 * when places exist, scrollable geofence directory, and empty-state onboarding view.
 */
export function PlacesDirectory() {
  const { state, actions } = usePlacesView();
  const hasPlaces = state.displayPlaces.length > 0;

  const renderPlaceCard = useCallback(
    ({ item }: { item: SafePlace }) => (
      <PlaceCardItem
        place={item}
        onEdit={actions.openEditModal}
        onDelete={actions.deletePlace}
      />
    ),
    [actions.openEditModal, actions.deletePlace]
  );

  const listHeader = useMemo(() => {
    if (!hasPlaces) return undefined;
    return (
      <View style={styles.stickyHeaderBackdrop}>
        <TouchableOpacity
          testID="places-header-add-cta"
          style={styles.addDashedCard}
          onPress={actions.openCreateModal}
          activeOpacity={0.85}
          accessibilityLabel="Add Safe Place">
          <Ionicons name="pin" size={18} color={DesignTokens.colors.accentCyan} />
          <Text style={styles.addDashedCardText}>Add Safe Place</Text>
        </TouchableOpacity>
      </View>
    );
  }, [hasPlaces, actions.openCreateModal]);

  return (
    <View style={styles.container}>
      <ScreenHeader title="Safe Places" />

      <FlatList
        data={state.displayPlaces}
        keyExtractor={keyExtractor}
        ListHeaderComponent={listHeader}
        stickyHeaderIndices={hasPlaces ? [0] : undefined}
        contentContainerStyle={[
          styles.listContent,
          !hasPlaces && styles.listContentEmpty,
        ]}
        showsVerticalScrollIndicator={false}
        renderItem={renderPlaceCard}
        ListEmptyComponent={<EmptyPlacesView onAddPlace={actions.openCreateModal} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: DesignTokens.spacing.xl,
    paddingBottom: 112,
    gap: DesignTokens.spacing.lg,
  },
  listContentEmpty: {
    paddingTop: DesignTokens.spacing.xl,
  },
  stickyHeaderBackdrop: {
    backgroundColor: DesignTokens.colors.bgPrimary,
    paddingTop: DesignTokens.spacing.lg,
    paddingBottom: DesignTokens.spacing.xs,
  },
  addDashedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.cyanTint,
    borderRadius: DesignTokens.radii.xl,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: DesignTokens.colors.cyanBorder,
    paddingVertical: DesignTokens.spacing.lg,
    paddingHorizontal: DesignTokens.spacing.xl,
  },
  addDashedCardText: {
    ...DesignTokens.typography.button,
    color: DesignTokens.colors.accentCyan,
  },
});
