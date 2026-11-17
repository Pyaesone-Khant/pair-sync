import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, Circle } from 'react-native-maps';
import { getDatabaseClient } from '../infrastructure/database/database-client';
import { Place } from '../domain/places/place';
import { useLocationStore } from '../presentation/stores/location-store';
import { usePinpointStore } from '../presentation/stores/pinpoint-store';
import {
  PLACE_ICONS,
  PLACE_ICON_CATEGORIES,
  PlaceCategory,
} from '../constants/place-icons';
import { DesignTokens } from '../constants/theme';

export interface SafePlace {
  id: string;
  name: string;
  category: 'home' | 'work' | 'gym' | 'other';
  icon?: string;
  radiusMeters: number;
  latitude: number;
  longitude: number;
  partnerPresent: boolean;
  lastEvent: string;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function PlacesScreen() {
  const insets = useSafeAreaInsets();
  const myTelemetry = useLocationStore((state) => state.myTelemetry);
  const peerTelemetry = useLocationStore((state) => state.peerTelemetry);
  const [places, setPlaces] = useState<SafePlace[]>([]);

  const placeRepo = useMemo(() => getDatabaseClient().getRepositories().placeRepo, []);

  // Load places from SQLite database on mount
  useEffect(() => {
    let mounted = true;
    async function loadPlaces() {
      try {
        const stored = await placeRepo.getAllPlaces();
        if (!mounted) return;

        setPlaces(
          stored.map((p) => {
            const lowerName = p.name.toLowerCase();
            let cat: 'home' | 'work' | 'gym' | 'other' = 'other';
            if (lowerName.includes('home')) cat = 'home';
            else if (lowerName.includes('office') || lowerName.includes('work')) cat = 'work';
            else if (lowerName.includes('gym') || lowerName.includes('fitness')) cat = 'gym';

            return {
              id: p.id,
              name: p.name,
              category: cat,
              icon: p.icon || (cat === 'home' ? 'home' : cat === 'work' ? 'briefcase' : cat === 'gym' ? 'barbell' : 'location'),
              radiusMeters: p.radiusMeters,
              latitude: p.coordinate.latitude,
              longitude: p.coordinate.longitude,
              partnerPresent: false,
              lastEvent: 'Geofence active',
            };
          })
        );
      } catch (err) {
        console.warn('[PlacesScreen] Failed to load places from SQLite:', err);
      }
    }

    loadPlaces();
    return () => {
      mounted = false;
    };
  }, [placeRepo]);

  // Dynamically calculate partner presence using the Place domain entity
  const displayPlaces = useMemo(() => {
    return places.map((p) => {
      let isPresent = p.partnerPresent;
      if (peerTelemetry.coordinate) {
        const placeEntity = new Place({
          id: p.id,
          name: p.name,
          coordinate: { latitude: p.latitude, longitude: p.longitude },
          radiusMeters: p.radiusMeters,
          icon: p.icon,
        });
        isPresent = placeEntity.containsCoordinate(peerTelemetry.coordinate);
      }
      return {
        ...p,
        partnerPresent: isPresent,
        lastEvent: isPresent ? 'Partner currently inside boundary' : p.lastEvent,
      };
    });
  }, [places, peerTelemetry.coordinate]);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingPlaceId, setEditingPlaceId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<'home' | 'work' | 'gym' | 'other'>('home');
  const [selectedIcon, setSelectedIcon] = useState<string>('home');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<PlaceCategory>('All');
  const [radiusInput, setRadiusInput] = useState(100);
  const [targetCoord, setTargetCoord] = useState<{ latitude: number; longitude: number }>({
    latitude: 16.8052,
    longitude: 96.1561,
  });

  const openPinpoint = usePinpointStore((state) => state.openPinpoint);

  const handleOpenPinpoint = () => {
    setModalVisible(false);
    openPinpoint({
      coordinate: targetCoord,
      radiusMeters: radiusInput,
      placeName: nameInput.trim() || undefined,
      icon: selectedIcon,
      onConfirm: (newCoord, newRadius) => {
        setTargetCoord(newCoord);
        setRadiusInput(newRadius);
        setModalVisible(true);
      },
      onCancel: () => {
        setModalVisible(true);
      },
    });
  };

  const filteredIcons = useMemo(() => {
    if (selectedCategoryFilter === 'All') {
      return PLACE_ICONS;
    }
    return PLACE_ICONS.filter((item) => item.category === selectedCategoryFilter);
  }, [selectedCategoryFilter]);

  const currentIconMetadata = useMemo(() => {
    return PLACE_ICONS.find((i) => i.name === selectedIcon) || {
      name: selectedIcon,
      label: selectedIcon,
      category: 'Custom',
    };
  }, [selectedIcon]);

  const openAddModal = () => {
    setEditingPlaceId(null);
    setNameInput('');
    setCategoryInput('home');
    setSelectedIcon('home');
    setSelectedCategoryFilter('All');
    setRadiusInput(100);
    setTargetCoord(myTelemetry.coordinate ?? { latitude: 16.8052, longitude: 96.1561 });
    setModalVisible(true);
  };

  const handleUseCurrentLocation = () => {
    if (myTelemetry.coordinate) {
      setTargetCoord(myTelemetry.coordinate);
    } else {
      Alert.alert('Location Pending', 'GPS coordinate is not yet acquired.');
    }
  };

  const openEditModal = (place: SafePlace) => {
    setEditingPlaceId(place.id);
    setNameInput(place.name);
    setCategoryInput(place.category);
    setSelectedIcon(place.icon || 'location');
    setSelectedCategoryFilter('All');
    setRadiusInput(place.radiusMeters);
    setTargetCoord({ latitude: place.latitude, longitude: place.longitude });
    setModalVisible(true);
  };

  const handleSavePlace = async () => {
    if (!nameInput.trim()) {
      Alert.alert('Validation Error', 'Please enter a name for the place.');
      return;
    }

    const placeId = editingPlaceId ?? Date.now().toString();
    const domainPlace = new Place({
      id: placeId,
      name: nameInput.trim(),
      coordinate: { latitude: targetCoord.latitude, longitude: targetCoord.longitude },
      radiusMeters: radiusInput,
      icon: selectedIcon,
    });

    try {
      await placeRepo.savePlace(domainPlace);
    } catch (err) {
      console.warn('[PlacesScreen] Failed to persist place to SQLite:', err);
    }

    if (editingPlaceId) {
      setPlaces((prev) =>
        prev.map((p) =>
          p.id === editingPlaceId
            ? {
                ...p,
                name: nameInput.trim(),
                category: categoryInput,
                icon: selectedIcon,
                radiusMeters: radiusInput,
                latitude: targetCoord.latitude,
                longitude: targetCoord.longitude,
              }
            : p
        )
      );
    } else {
      const newPlace: SafePlace = {
        id: placeId,
        name: nameInput.trim(),
        category: categoryInput,
        icon: selectedIcon,
        radiusMeters: radiusInput,
        latitude: targetCoord.latitude,
        longitude: targetCoord.longitude,
        partnerPresent: false,
        lastEvent: 'Added just now',
      };
      setPlaces((prev) => [...prev, newPlace]);
    }

    setModalVisible(false);
  };

  const handleDeletePlace = (id: string, name: string) => {
    Alert.alert(
      'Delete Safe Place',
      `Are you sure you want to remove "${name}"? Hardware geofence boundary alerts for this perimeter will be unregistered.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await placeRepo.deletePlace(id);
            } catch (err) {
              console.warn('[PlacesScreen] Failed to delete place from SQLite:', err);
            }
            setPlaces((prev) => prev.filter((p) => p.id !== id));
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <View style={styles.titleContainer}>
              <Text style={styles.title}>Safe Places</Text>
            </View>

            <TouchableOpacity
              style={styles.addBtn}
              onPress={openAddModal}
              activeOpacity={0.8}
              accessibilityLabel="Add Safe Place">
              <Ionicons name="pin" size={20} color={DesignTokens.colors.bgPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Places List */}
        <FlatList
          data={displayPlaces}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={styles.placeCard}>
              {/* Card Header */}
              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderLeft}>
                  <View
                    style={[
                      styles.iconCircle,
                      item.partnerPresent ? styles.iconCircleActive : styles.iconCircleInactive,
                    ]}>
                    <Ionicons
                      name={(item.icon as keyof typeof Ionicons.glyphMap) || 'location'}
                      size={20}
                      color={item.partnerPresent ? DesignTokens.colors.accentEmerald : DesignTokens.colors.accentCyan}
                    />
                  </View>

                  <View style={styles.nameAndCategoryCol}>
                    <Text style={styles.placeName}>{item.name}</Text>
                    <View style={styles.geofenceChipRow}>
                      <Ionicons name="radio-outline" size={12} color={DesignTokens.colors.accentCyan} />
                      <Text style={styles.radiusChipText}>{item.radiusMeters}m perimeter</Text>
                    </View>
                  </View>
                </View>

                {/* Presence Status Badge */}
                <View
                  style={[
                    styles.presenceBadge,
                    item.partnerPresent ? styles.presenceBadgeActive : styles.presenceBadgeInactive,
                  ]}>
                  <Ionicons
                    name={item.partnerPresent ? 'radio' : 'radio-outline'}
                    size={11}
                    color={item.partnerPresent ? DesignTokens.colors.accentEmerald : DesignTokens.colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.presenceBadgeText,
                      item.partnerPresent
                        ? styles.presenceBadgeTextActive
                        : styles.presenceBadgeTextInactive,
                    ]}>
                    {item.partnerPresent ? 'Partner Inside' : 'Outside'}
                  </Text>
                </View>
              </View>

              {/* Card Meta Row */}
              <View style={styles.cardMetaRow}>
                <View style={styles.eventInfoRow}>
                  <Ionicons name="pricetag-outline" size={12} color={DesignTokens.colors.textMuted} />
                  <Text style={styles.categoryBadgeText}>
                    {item.category.charAt(0).toUpperCase() + item.category.slice(1)}
                  </Text>
                </View>
                <View style={styles.coordInfoRow}>
                  <Ionicons name="compass-outline" size={12} color={DesignTokens.colors.textMuted} />
                  <Text style={styles.coordText}>
                    {item.latitude.toFixed(4)}°, {item.longitude.toFixed(4)}°
                  </Text>
                </View>
              </View>

              {/* Divider */}
              <View style={styles.cardDivider} />

              {/* Card Footer Actions */}
              <View style={styles.cardFooter}>
                <View style={styles.cardFooterLeft}>
                  <Ionicons
                    name={item.partnerPresent ? 'checkmark-circle' : 'time-outline'}
                    size={14}
                    color={item.partnerPresent ? DesignTokens.colors.accentEmerald : DesignTokens.colors.textMuted}
                  />
                  <Text style={styles.lastEventText}>{item.lastEvent}</Text>
                </View>

                {/* Quick Edit and Delete Icon Actions */}
                <View style={styles.cardActionGroup}>
                  <TouchableOpacity
                    style={styles.actionIconBtn}
                    onPress={() => openEditModal(item)}
                    accessibilityLabel={`Edit ${item.name}`}>
                    <Ionicons name="pencil-sharp" size={15} color={DesignTokens.colors.textSecondary} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionIconBtn, styles.deleteIconBtn]}
                    onPress={() => handleDeletePlace(item.id, item.name)}
                    accessibilityLabel={`Delete ${item.name}`}>
                    <Ionicons name="trash-outline" size={15} color={DesignTokens.colors.accentRose} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconBadge}>
                <Ionicons name="shield-checkmark-outline" size={38} color={DesignTokens.colors.accentCyan} />
              </View>
              <Text style={styles.emptyTitle}>No Safe Places Configured</Text>
              <Text style={styles.emptySubtitle}>
                Create geofenced zones (like Home or Office) to receive private automated arrival and departure alerts.
              </Text>
              <TouchableOpacity style={styles.emptyAddBtn} onPress={openAddModal} activeOpacity={0.85}>
                <Ionicons name="pin" size={17} color={DesignTokens.colors.bgPrimary} />
                <Text style={styles.emptyAddBtnText}>Add Safe Place</Text>
              </TouchableOpacity>
            </View>
          }
        />

        {/* Add/Edit Safe Place Modal (Form View Only) */}
        <Modal
          visible={modalVisible}
          animationType="slide"
          transparent
          onRequestClose={() => setModalVisible(false)}>
          <KeyboardAvoidingView
            style={styles.modalOverlay}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
              <View style={styles.modalContent}>
                {/* Modal Top Bar */}
                <View style={styles.modalHeaderRow}>
                  <View>
                    <Text style={styles.modalTitle}>
                      {editingPlaceId ? 'Edit Safe Place' : 'New Safe Place'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.modalCloseBtn}
                    onPress={() => setModalVisible(false)}>
                    <Ionicons name="close" size={20} color={DesignTokens.colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.modalScrollContent}>
                  {/* Live Geofence Map Preview (Compact with Tap to Expand) */}
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.modalMapWrapper}
                    onPress={handleOpenPinpoint}
                    accessibilityLabel="Tap to expand fullscreen map">
                    <MapView
                      style={styles.modalMap}
                      userInterfaceStyle="dark"
                      region={{
                        latitude: targetCoord.latitude,
                        longitude: targetCoord.longitude,
                        latitudeDelta: 0.008,
                        longitudeDelta: 0.008,
                      }}
                      scrollEnabled={false}
                      zoomEnabled={false}
                      pointerEvents="none">
                      <Circle
                        center={targetCoord}
                        radius={radiusInput}
                        fillColor={DesignTokens.colors.cyanBorderSoft}
                        strokeColor={DesignTokens.colors.accentCyan}
                        strokeWidth={2}
                      />
                      <Marker coordinate={targetCoord} />
                    </MapView>

                    {/* Expand Floating Badge */}
                    <View style={styles.expandActionBadge}>
                      <Ionicons name="expand" size={13} color={DesignTokens.colors.bgPrimary} />
                      <Text style={styles.expandActionBadgeText}>Expand & Pinpoint</Text>
                    </View>

                    <View style={styles.mapRadiusBadge}>
                      <Ionicons name="radio-outline" size={12} color={DesignTokens.colors.accentCyan} />
                      <Text style={styles.mapRadiusBadgeText}>
                        {radiusInput}m Perimeter • Tap to expand map
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Quick Location Action Button */}
                  <TouchableOpacity
                    style={styles.currentLocationBtn}
                    onPress={handleUseCurrentLocation}
                    activeOpacity={0.7}
                    accessibilityLabel="Use Current Location">
                    <Ionicons name="locate" size={15} color={DesignTokens.colors.accentCyan} />
                    <Text style={styles.currentLocationBtnText}>Center on My Current GPS Location</Text>
                  </TouchableOpacity>

                  {/* Open Fullscreen Precision Map Mode Button */}
                  <TouchableOpacity
                    style={styles.expandFullMapBtn}
                    onPress={handleOpenPinpoint}
                    activeOpacity={0.8}
                    accessibilityLabel="Open Full Screen Precision Map">
                    <Ionicons name="scan" size={16} color={DesignTokens.colors.bgPrimary} />
                    <Text style={styles.expandFullMapBtnText}>Open Precision Map Mode (Full Screen)</Text>
                  </TouchableOpacity>

                  {/* Name Input */}
                  <Text style={styles.inputLabel}>Place Name</Text>
                  <View style={styles.inputContainer}>
                    <Ionicons name="bookmark-outline" size={16} color={DesignTokens.colors.textMuted} style={styles.inputIcon} />
                    <TextInput
                      style={styles.modalInput}
                      placeholder="e.g. Home, Office, Gym, Studio"
                      placeholderTextColor={DesignTokens.colors.textMuted}
                      value={nameInput}
                      onChangeText={setNameInput}
                    />
                    {nameInput.length > 0 && (
                      <TouchableOpacity onPress={() => setNameInput('')}>
                        <Ionicons name="close-circle" size={16} color={DesignTokens.colors.textMuted} />
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Safe Places Icon Hub */}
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

                  {/* Category Filter Tabs */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.categoryFilterScroll}>
                    {PLACE_ICON_CATEGORIES.map((cat) => {
                      const isActive = selectedCategoryFilter === cat;
                      return (
                        <TouchableOpacity
                          key={cat}
                          style={[
                            styles.categoryFilterChip,
                            isActive && styles.categoryFilterChipActive,
                          ]}
                          onPress={() => setSelectedCategoryFilter(cat)}>
                          <Text
                            style={[
                              styles.categoryFilterChipText,
                              isActive && styles.categoryFilterChipTextActive,
                            ]}>
                            {cat}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  {/* Icon Grid Hub */}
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
                            onPress={() => {
                              setSelectedIcon(iconItem.name);
                              if (iconItem.category === 'Living') setCategoryInput('home');
                              else if (iconItem.category === 'Work') setCategoryInput('work');
                              else if (iconItem.category === 'Health') setCategoryInput('gym');
                              else setCategoryInput('other');
                            }}>
                            <Ionicons
                              name={iconItem.name as keyof typeof Ionicons.glyphMap}
                              size={20}
                              color={isSelected ? DesignTokens.colors.accentCyan : DesignTokens.colors.textSecondary}
                            />
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.iconTileLabel,
                                isSelected && styles.iconTileLabelSelected,
                              ]}>
                              {iconItem.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  {/* Radius Presets */}
                  <Text style={styles.inputLabel}>
                    Geofence Radius ({radiusInput}m)
                  </Text>
                  <View style={styles.radiusRow}>
                    {[50, 100, 150, 250, 500].map((r) => (
                      <TouchableOpacity
                        key={r}
                        style={[styles.radiusBtn, radiusInput === r && styles.radiusBtnActive]}
                        onPress={() => setRadiusInput(r)}>
                        <Text
                          style={[
                            styles.radiusBtnText,
                            radiusInput === r && styles.radiusBtnTextActive,
                          ]}>
                          {r}m
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Modal Buttons */}
                  <View style={styles.modalButtonsRow}>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => setModalVisible(false)}>
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.saveBtn} onPress={handleSavePlace}>
                      <Ionicons name="checkmark" size={16} color={DesignTokens.colors.bgPrimary} />
                      <Text style={styles.saveBtnText}>Save Safe Place</Text>
                    </TouchableOpacity>
                  </View>
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
  },
  container: {
    flex: 1,
    paddingBottom: 70,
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
  subtitle: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.screenSubtitle,
    marginTop: 3,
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
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: DesignTokens.colors.bgCard,
    marginHorizontal: DesignTokens.spacing.xl,
    marginBottom: DesignTokens.spacing.md,
    paddingHorizontal: DesignTokens.spacing.lg,
    paddingVertical: DesignTokens.spacing.md,
    borderRadius: DesignTokens.radii.base,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
  },
  statusBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.sm,
  },
  statusIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.accentEmerald,
  },
  statusBannerTitle: {
    color: DesignTokens.colors.textLight,
    ...DesignTokens.typography.meta,
  },
  statusBannerDivider: {
    color: DesignTokens.colors.textDim,
    ...DesignTokens.typography.screenSubtitle,
  },
  statusBannerHighlight: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.metaBold,
  },
  engineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    backgroundColor: DesignTokens.colors.cyanTintSubtle,
    paddingHorizontal: DesignTokens.spacing.md,
    paddingVertical: 3,
    borderRadius: DesignTokens.radii.sm,
  },
  engineBadgeText: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.micro,
  },
  listContent: {
    padding: DesignTokens.spacing.xl,
    gap: DesignTokens.spacing.lg,
  },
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
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 70,
    paddingHorizontal: 28,
    gap: DesignTokens.spacing.base,
  },
  emptyIconBadge: {
    width: 68,
    height: 68,
    borderRadius: DesignTokens.radii.pill,
    backgroundColor: DesignTokens.colors.bgCard,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: DesignTokens.spacing.xs,
  },
  emptyTitle: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.sectionHeading,
  },
  emptySubtitle: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.caption,
    fontWeight: DesignTokens.typography.weights.regular,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.accentCyan,
    paddingVertical: DesignTokens.spacing.base,
    paddingHorizontal: DesignTokens.spacing.xxl,
    borderRadius: DesignTokens.radii.base,
    marginTop: DesignTokens.spacing.md,
  },
  emptyAddBtnText: {
    color: DesignTokens.colors.bgPrimary,
    ...DesignTokens.typography.button,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: DesignTokens.colors.scrimModal,
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderTopLeftRadius: DesignTokens.radii.modal,
    borderTopRightRadius: DesignTokens.radii.modal,
    paddingHorizontal: DesignTokens.spacing.xxl,
    paddingTop: DesignTokens.spacing.xxl,
    paddingBottom: 28,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    maxHeight: '90%',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: DesignTokens.spacing.xl,
  },
  modalTitle: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.modalTitle,
  },
  modalSubtitle: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.screenSubtitle,
    marginTop: DesignTokens.spacing.xxs,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalScrollContent: {
    paddingBottom: DesignTokens.spacing.compact,
  },
  modalMapWrapper: {
    height: 140,
    borderRadius: DesignTokens.radii.card,
    overflow: 'hidden',
    marginBottom: DesignTokens.spacing.xl,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    position: 'relative',
  },
  modalMap: {
    ...StyleSheet.absoluteFill,
  },
  mapRadiusBadge: {
    position: 'absolute',
    bottom: DesignTokens.spacing.md,
    right: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.overlayDarkStrong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    paddingHorizontal: DesignTokens.spacing.md,
    paddingVertical: DesignTokens.spacing.xs,
    borderRadius: DesignTokens.radii.sm,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
  },
  mapRadiusBadgeText: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.badge,
  },
  inputLabel: {
    color: DesignTokens.colors.textLabel,
    ...DesignTokens.typography.sectionLabel,
    marginTop: DesignTokens.spacing.compact,
    marginBottom: DesignTokens.spacing.sm,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DesignTokens.colors.bgPrimary,
    borderRadius: DesignTokens.radii.base,
    paddingHorizontal: DesignTokens.spacing.base,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
  },
  inputIcon: {
    marginRight: DesignTokens.spacing.md,
  },
  modalInput: {
    flex: 1,
    paddingVertical: DesignTokens.spacing.base,
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.body,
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
  radiusRow: {
    flexDirection: 'row',
    gap: DesignTokens.spacing.md,
  },
  radiusBtn: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
    paddingVertical: DesignTokens.spacing.compact,
    borderRadius: DesignTokens.radii.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
  },
  radiusBtnActive: {
    backgroundColor: DesignTokens.colors.accentCyan,
    borderColor: DesignTokens.colors.accentCyan,
  },
  radiusBtnText: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.metaBold,
  },
  radiusBtnTextActive: {
    color: DesignTokens.colors.bgPrimary,
  },
  modalButtonsRow: {
    flexDirection: 'row',
    gap: DesignTokens.spacing.base,
    marginTop: DesignTokens.spacing.xxl,
    marginBottom: DesignTokens.spacing.md,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgElevated,
    paddingVertical: DesignTokens.spacing.lg,
    borderRadius: DesignTokens.radii.base,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
  },
  cancelBtnText: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.label,
  },
  saveBtn: {
    flex: 2,
    backgroundColor: DesignTokens.colors.accentCyan,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.sm,
    paddingVertical: DesignTokens.spacing.lg,
    borderRadius: DesignTokens.radii.base,
  },
  saveBtnText: {
    color: DesignTokens.colors.bgPrimary,
    ...DesignTokens.typography.button,
  },
  currentLocationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.sm,
    backgroundColor: DesignTokens.colors.bgElevated,
    paddingVertical: DesignTokens.spacing.compact,
    borderRadius: DesignTokens.radii.md,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    marginBottom: DesignTokens.spacing.md,
  },
  currentLocationBtnText: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.metaBold,
    letterSpacing: -0.2,
  },
  expandActionBadge: {
    position: 'absolute',
    top: DesignTokens.spacing.compact,
    right: DesignTokens.spacing.compact,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: DesignTokens.colors.accentCyan,
    paddingHorizontal: DesignTokens.spacing.compact,
    paddingVertical: 5,
    borderRadius: DesignTokens.radii.base,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  expandActionBadgeText: {
    color: DesignTokens.colors.bgPrimary,
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.bold,
  },
  expandFullMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.cyanTintMedium,
    borderWidth: 1,
    borderColor: DesignTokens.colors.accentCyan,
    paddingVertical: 11,
    borderRadius: DesignTokens.radii.base,
    marginTop: DesignTokens.spacing.xs,
    marginBottom: DesignTokens.spacing.xl,
  },
  expandFullMapBtnText: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.captionBold,
    fontWeight: DesignTokens.typography.weights.bold,
  },
  precisionMarker: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  precisionMarkerInner: {
    width: 38,
    height: 38,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgPrimary,
    borderWidth: 2,
    borderColor: DesignTokens.colors.accentCyan,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: DesignTokens.colors.accentCyan,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 4,
  },
  precisionMarkerArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderStyle: 'solid',
    backgroundColor: 'transparent',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: DesignTokens.colors.accentCyan,
    marginTop: -1,
  },
});
