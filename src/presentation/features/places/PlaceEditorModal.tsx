import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { PlaceIconHub } from '@/presentation/features/places/PlaceIconHub';
import { PlaceRadiusSelector } from '@/presentation/features/places/PlaceRadiusSelector';
import { usePlacesView } from '@/presentation/features/places/PlacesContext';

interface PlaceEditorSheetProps {
  title: string;
}

function PlaceEditorSheet({ title }: PlaceEditorSheetProps) {
  const { state, actions } = usePlacesView();

  return (
    <Modal
      visible={state.modalVisible}
      animationType="slide"
      transparent
      onRequestClose={actions.closeModal}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeaderRow}>
            <View>
              <Text style={styles.modalTitle}>{title}</Text>
            </View>
            <TouchableOpacity style={styles.modalCloseBtn} onPress={actions.closeModal}>
              <Ionicons name="close" size={20} color={DesignTokens.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalScrollContent}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.modalMapWrapper}
              onPress={actions.openPinpointMap}
              accessibilityLabel="Tap to expand fullscreen map">
              <MapView
                style={styles.modalMap}
                userInterfaceStyle="dark"
                region={{
                  latitude: state.targetCoord.latitude,
                  longitude: state.targetCoord.longitude,
                  latitudeDelta: 0.008,
                  longitudeDelta: 0.008,
                }}
                scrollEnabled={false}
                zoomEnabled={false}
                pointerEvents="none">
                <Circle
                  center={state.targetCoord}
                  radius={state.radiusInput}
                  fillColor={DesignTokens.colors.cyanBorderSoft}
                  strokeColor={DesignTokens.colors.accentCyan}
                  strokeWidth={2}
                />
                <Marker coordinate={state.targetCoord} />
              </MapView>

              <View style={styles.expandActionBadge}>
                <Ionicons name="expand" size={13} color={DesignTokens.colors.bgPrimary} />
                <Text style={styles.expandActionBadgeText}>Expand & Pinpoint</Text>
              </View>

              <View style={styles.mapRadiusBadge}>
                <Ionicons name="radio-outline" size={12} color={DesignTokens.colors.accentCyan} />
                <Text style={styles.mapRadiusBadgeText}>
                  {state.radiusInput}m Perimeter • Tap to expand map
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.currentLocationBtn}
              onPress={actions.useCurrentLocation}
              activeOpacity={0.7}
              accessibilityLabel="Use Current Location">
              <Ionicons name="locate" size={15} color={DesignTokens.colors.accentCyan} />
              <Text style={styles.currentLocationBtnText}>Center on My Current GPS Location</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.expandFullMapBtn}
              onPress={actions.openPinpointMap}
              activeOpacity={0.8}
              accessibilityLabel="Open Full Screen Precision Map">
              <Ionicons name="scan" size={16} color={DesignTokens.colors.bgPrimary} />
              <Text style={styles.expandFullMapBtnText}>
                Open Precision Map Mode (Full Screen)
              </Text>
            </TouchableOpacity>

            <Text style={styles.inputLabel}>Place Name</Text>
            <View style={styles.inputContainer}>
              <Ionicons
                name="bookmark-outline"
                size={16}
                color={DesignTokens.colors.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. Home, Office, Gym, Studio"
                placeholderTextColor={DesignTokens.colors.textMuted}
                value={state.nameInput}
                onChangeText={actions.setNameInput}
              />
              {state.nameInput.length > 0 ? (
                <TouchableOpacity onPress={() => actions.setNameInput('')}>
                  <Ionicons name="close-circle" size={16} color={DesignTokens.colors.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>

            <PlaceIconHub
              selectedIcon={state.selectedIcon}
              currentIconMetadata={state.currentIconMetadata}
              selectedCategoryFilter={state.selectedCategoryFilter}
              filteredIcons={state.filteredIcons}
              onSelectCategoryFilter={actions.setSelectedCategoryFilter}
              onSelectIcon={actions.selectIcon}
            />

            <PlaceRadiusSelector
              radiusMeters={state.radiusInput}
              onSelectRadius={actions.setRadiusInput}
            />

            <View style={styles.modalButtonsRow}>
              <TouchableOpacity
                testID="place-editor-cancel-btn"
                style={styles.cancelBtn}
                onPress={actions.closeModal}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                testID="place-editor-save-btn"
                style={styles.saveBtn}
                onPress={actions.savePlace}>
                <Ionicons name="checkmark" size={16} color={DesignTokens.colors.bgPrimary} />
                <Text style={styles.saveBtnText}>Save Safe Place</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/**
 * Explicit Create variant composing {@link PlaceEditorSheet} for adding new Safe Places.
 */
export function CreateSafePlaceModal() {
  return <PlaceEditorSheet title="New Safe Place" />;
}

/**
 * Explicit Edit variant composing {@link PlaceEditorSheet} for updating existing Safe Places.
 */
export function EditSafePlaceModal() {
  return <PlaceEditorSheet title="Edit Safe Place" />;
}

/**
 * Renders the appropriate explicit Create or Edit Safe Place modal variant.
 */
export function PlaceEditorModal() {
  const { state } = usePlacesView();
  if (state.editorMode === 'edit') {
    return <EditSafePlaceModal />;
  }
  return <CreateSafePlaceModal />;
}

const styles = StyleSheet.create({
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
});
