import React, { useCallback } from 'react';
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { ScreenHeader } from '@/presentation/components/ui/ScreenHeader';
import { EmptyPlacesView } from '@/presentation/features/places/EmptyPlacesView';
import { PlaceCardItem } from '@/presentation/features/places/PlaceCardItem';
import { SafePlace } from '@/presentation/features/places/place-view-model';
import { usePlacesView } from '@/presentation/features/places/PlacesContext';

const keyExtractor = (item: SafePlace): string => item.id;

/**
 * Displays the Safe Places header, scrollable geofence card directory with live peer
 * presence badges, empty-state onboarding trigger, and conditional bottom-right FAB.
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

  return (
    <View style={styles.container}>
      <ScreenHeader title="Safe Places" />

      <FlatList
        data={state.displayPlaces}
        keyExtractor={keyExtractor}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: hasPlaces ? 168 : 112 },
        ]}
        showsVerticalScrollIndicator={false}
        renderItem={renderPlaceCard}
        ListEmptyComponent={<EmptyPlacesView onAddPlace={actions.openCreateModal} />}
      />

      {hasPlaces ? (
        <TouchableOpacity
          testID="places-fab-add"
          style={styles.fabAddBtn}
          onPress={actions.openCreateModal}
          activeOpacity={0.85}
          accessibilityLabel="Add Safe Place">
          <Ionicons name="add" size={26} color={DesignTokens.colors.bgPrimary} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  listContent: {
    padding: DesignTokens.spacing.xl,
    gap: DesignTokens.spacing.lg,
  },
  fabAddBtn: {
    position: 'absolute',
    bottom: 96,
    right: DesignTokens.spacing.xl,
    width: 52,
    height: 52,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentCyan,
    borderWidth: 2,
    borderColor: DesignTokens.colors.bgPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
});
