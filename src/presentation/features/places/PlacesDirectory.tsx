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
 * presence badges, and empty-state onboarding trigger.
 */
export function PlacesDirectory() {
  const { state, actions } = usePlacesView();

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
      <ScreenHeader title="Safe Places">
        <TouchableOpacity
          style={styles.addBtn}
          onPress={actions.openCreateModal}
          activeOpacity={0.8}
          accessibilityLabel="Add Safe Place">
          <Ionicons name="pin" size={20} color={DesignTokens.colors.bgPrimary} />
        </TouchableOpacity>
      </ScreenHeader>

      <FlatList
        data={state.displayPlaces}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContent}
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
  addBtn: {
    backgroundColor: DesignTokens.colors.accentCyan,
    width: 40,
    height: 40,
    borderRadius: DesignTokens.radii.base,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    shadowColor: DesignTokens.colors.accentCyan,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  listContent: {
    padding: DesignTokens.spacing.xl,
    paddingBottom: 112,
    gap: DesignTokens.spacing.lg,
  },
});
