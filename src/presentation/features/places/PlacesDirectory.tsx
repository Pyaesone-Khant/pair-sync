import React, { useCallback } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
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
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Safe Places</Text>
          </View>

          <TouchableOpacity
            style={styles.addBtn}
            onPress={actions.openCreateModal}
            activeOpacity={0.8}
            accessibilityLabel="Add Safe Place">
            <Ionicons name="pin" size={20} color={DesignTokens.colors.bgPrimary} />
          </TouchableOpacity>
        </View>
      </View>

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
  header: {
    paddingHorizontal: DesignTokens.spacing.xxl,
    paddingTop: DesignTokens.spacing.xl,
    paddingBottom: DesignTokens.spacing.base,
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
