import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignTokens } from '@/constants/theme';
import { formatCompactCoordinate } from '@/application/services/location-share-resolver';
import { useChatView } from '@/presentation/features/chat/ChatContext';
import { LocationMiniMapPreview } from '@/presentation/features/chat/LocationMiniMapPreview';

/**
 * GPS-locked live location preview bottom sheet. Users cannot alter the pin location or
 * edit the resolved Safe Place / address title, and can optionally attach a short personal note.
 */
export function LocationShareSheet() {
  const { state, actions } = useChatView();
  const [noteInput, setNoteInput] = useState('');

  useEffect(() => {
    if (state.locationShareSheetVisible) {
      setNoteInput('');
    }
  }, [state.locationShareSheetVisible]);

  const draft = state.locationDraft;
  const isSafePlace = Boolean(draft?.placeId);
  const canConfirm = Boolean(draft) && !state.locationSending;

  const handleConfirm = () => {
    if (!canConfirm) return;
    actions.confirmLocationShare(noteInput.trim() || undefined);
  };

  return (
    <Modal
      visible={state.locationShareSheetVisible}
      animationType="slide"
      transparent
      onRequestClose={actions.closeLocationShareSheet}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheetContainer}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.headerTitle}>Share Current Location</Text>
              <Text style={styles.headerSubtitle}>
                Live GPS snapshot · Position locked for accuracy
              </Text>
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={actions.closeLocationShareSheet}
              accessibilityLabel="Close location preview">
              <Ionicons name="close" size={20} color={DesignTokens.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.previewCard}>
            {draft ? (
              <View style={styles.mapWrapper}>
                <LocationMiniMapPreview
                  latitude={draft.latitude}
                  longitude={draft.longitude}
                  iconName={draft.placeIcon || (isSafePlace ? 'shield-checkmark' : 'location')}
                  height={148}
                />
                <View style={styles.lockedBadge}>
                  <Ionicons
                    name="lock-closed"
                    size={11}
                    color={DesignTokens.colors.accentCyan}
                  />
                  <Text style={styles.lockedBadgeText}>Current GPS</Text>
                </View>
              </View>
            ) : (
              <View style={styles.loadingBox}>
                {state.locationDraftLoading ? (
                  <>
                    <ActivityIndicator size="small" color={DesignTokens.colors.accentCyan} />
                    <Text style={styles.loadingText}>Acquiring current GPS fix...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons
                      name="alert-circle-outline"
                      size={24}
                      color={DesignTokens.colors.accentDanger}
                    />
                    <Text style={styles.errorText}>
                      {state.locationDraftError || 'Location unavailable right now.'}
                    </Text>
                  </>
                )}
              </View>
            )}

            <View style={styles.resolvedDetailsRow}>
              <View style={styles.placeIconBox}>
                <Ionicons
                  name={
                    (draft?.placeIcon as keyof typeof Ionicons.glyphMap) ||
                    (isSafePlace ? 'shield-checkmark' : 'location')
                  }
                  size={18}
                  color={
                    isSafePlace ? DesignTokens.colors.accentEmerald : DesignTokens.colors.accentCyan
                  }
                />
              </View>

              <View style={styles.resolvedTextCol}>
                <Text style={styles.resolvedBadgeLabel}>
                  {isSafePlace ? 'SAFE PLACE' : 'CURRENT LOCATION'}
                </Text>
                <Text style={styles.resolvedTitle} numberOfLines={1}>
                  {draft ? draft.title : 'Resolving place name...'}
                </Text>
                <Text style={styles.resolvedSubtitle} numberOfLines={2}>
                  {draft
                    ? draft.subtitle || formatCompactCoordinate(draft)
                    : 'Waiting for GPS coordinates'}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.refreshBtn}
                onPress={actions.refreshLocationDraft}
                disabled={state.locationDraftLoading}
                accessibilityLabel="Refresh current GPS fix">
                <Ionicons
                  name="refresh"
                  size={17}
                  color={
                    state.locationDraftLoading
                      ? DesignTokens.colors.textMuted
                      : DesignTokens.colors.accentCyan
                  }
                />
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.noteFieldLabel}>OPTIONAL NOTE</Text>
          <TextInput
            style={styles.noteInput}
            placeholder="Add a quick note (e.g. Waiting outside)"
            placeholderTextColor={DesignTokens.colors.textMuted}
            value={noteInput}
            onChangeText={setNoteInput}
            maxLength={140}
            returnKeyType="done"
            accessibilityLabel="Optional location note"
          />

          <TouchableOpacity
            testID="share-location-confirm-btn"
            style={[styles.sendBtn, !canConfirm && styles.sendBtnDisabled]}
            onPress={handleConfirm}
            disabled={!canConfirm}
            activeOpacity={0.85}
            accessibilityLabel="Send location card">
            {state.locationSending ? (
              <ActivityIndicator size="small" color={DesignTokens.colors.bgPrimary} />
            ) : (
              <>
                <Ionicons
                  name="send"
                  size={16}
                  color={canConfirm ? DesignTokens.colors.bgPrimary : DesignTokens.colors.textMuted}
                />
                <Text
                  style={[
                    styles.sendBtnText,
                    !canConfirm && styles.sendBtnTextDisabled,
                  ]}>
                  Send Location Card
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: DesignTokens.colors.scrim,
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderTopLeftRadius: DesignTokens.radii.modal,
    borderTopRightRadius: DesignTokens.radii.modal,
    paddingHorizontal: DesignTokens.spacing.xxl,
    paddingTop: DesignTokens.spacing.xxl,
    paddingBottom: 28,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: DesignTokens.spacing.xl,
  },
  headerTitle: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.modalTitle,
  },
  headerSubtitle: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.meta,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewCard: {
    backgroundColor: DesignTokens.colors.bgPrimary,
    borderRadius: DesignTokens.radii.card,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    overflow: 'hidden',
    marginBottom: DesignTokens.spacing.xl,
  },
  mapWrapper: {
    position: 'relative',
  },
  lockedBadge: {
    position: 'absolute',
    top: DesignTokens.spacing.compact,
    left: DesignTokens.spacing.compact,
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xs,
    backgroundColor: DesignTokens.colors.overlayDark,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    borderRadius: DesignTokens.radii.full,
    paddingHorizontal: DesignTokens.spacing.compact,
    paddingVertical: DesignTokens.spacing.xs,
  },
  lockedBadgeText: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.badge,
  },
  loadingBox: {
    height: 148,
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.md,
    paddingHorizontal: DesignTokens.spacing.xl,
  },
  loadingText: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.caption,
  },
  errorText: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.caption,
    textAlign: 'center',
  },
  resolvedDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: DesignTokens.spacing.lg,
    gap: DesignTokens.spacing.base,
    borderTopWidth: 1,
    borderTopColor: DesignTokens.colors.borderSubtle,
  },
  placeIconBox: {
    width: 40,
    height: 40,
    borderRadius: DesignTokens.radii.base,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resolvedTextCol: {
    flex: 1,
    gap: 2,
  },
  resolvedBadgeLabel: {
    color: DesignTokens.colors.accentCyan,
    ...DesignTokens.typography.micro,
    letterSpacing: 0.5,
  },
  resolvedTitle: {
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.bodyLg,
  },
  resolvedSubtitle: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.meta,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteFieldLabel: {
    color: DesignTokens.colors.textSecondary,
    ...DesignTokens.typography.sectionLabel,
    marginBottom: DesignTokens.spacing.md,
  },
  noteInput: {
    backgroundColor: DesignTokens.colors.bgPrimary,
    color: DesignTokens.colors.textPrimary,
    ...DesignTokens.typography.body,
    borderRadius: DesignTokens.radii.base,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    paddingHorizontal: DesignTokens.spacing.lg,
    paddingVertical: DesignTokens.spacing.base,
    marginBottom: DesignTokens.spacing.xl,
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.accentCyan,
    borderRadius: DesignTokens.radii.card,
    paddingVertical: DesignTokens.spacing.lg,
  },
  sendBtnDisabled: {
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
  },
  sendBtnText: {
    color: DesignTokens.colors.bgPrimary,
    ...DesignTokens.typography.button,
  },
  sendBtnTextDisabled: {
    color: DesignTokens.colors.textMuted,
  },
});
