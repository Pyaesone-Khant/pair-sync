import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../stores/auth-store';
import { getSupabaseAuthService } from '../../infrastructure/auth/supabase-auth-service';
import { DesignTokens } from '../../constants/theme';

/**
 * High-aesthetic Google Sign-In & Onboarding Screen.
 * Presented on app startup whenever the user is unauthenticated.
 * Adheres to ADR 0006 (Hybrid Identity), frontend-design, and Vercel design principles.
 */
export const LoginScreen: React.FC = () => {
  const { isLoading, error, signInWithGoogle } = useAuthStore();
  const authService = getSupabaseAuthService();

  const handleGoogleSignIn = async () => {
    try {
      const user = await signInWithGoogle(authService);
      if (user) {
        Alert.alert(
          'Google Account Connected',
          `Welcome, ${user.getDisplayName()}! Proceeding to your private sync.`
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign in failed';
      Alert.alert('Sign-In Error', msg);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <View style={styles.container}>
        {/* Top Hero Brand Section */}
        <View style={styles.heroSection}>
          <View style={styles.iconContainer}>
            <Image
              source={require('../../../assets/images/icon.png')}
              style={styles.brandLogo}
              resizeMode="cover"
            />
          </View>

          <Text style={styles.brandTitle}>PairSync</Text>
        </View>

        {/* Security & Feature Badges */}
        <View style={styles.featureCardsContainer}>
          <View style={styles.featureRow}>
            <View style={styles.featureIconBadge}>
              <Ionicons name="navigate" size={20} color={DesignTokens.colors.accentEmerald} />
            </View>
            <Text style={styles.featureTitle}>Live Radar & Presence</Text>
          </View>

          <View style={styles.featureRow}>
            <View style={styles.featureIconBadge}>
              <Ionicons name="shield-checkmark" size={20} color={DesignTokens.colors.accentCyan} />
            </View>
            <Text style={styles.featureTitle}>Safe Places Geofencing</Text>
          </View>

          <View style={styles.featureRow}>
            <View style={styles.featureIconBadge}>
              <Ionicons name="chatbubbles" size={20} color={DesignTokens.colors.accentRose} />
            </View>
            <Text style={styles.featureTitle}>1-to-1 Calls & Chat</Text>
          </View>
        </View>

        {/* Authentication Action Section */}
        <View style={styles.actionSection}>
          {error && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={16} color={DesignTokens.colors.accentRose} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Primary Google Sign-In Button */}
          <TouchableOpacity
            style={styles.googleBtn}
            onPress={handleGoogleSignIn}
            disabled={isLoading}
            activeOpacity={0.85}
            accessibilityLabel="Continue with Google">
            {isLoading ? (
              <ActivityIndicator size="small" color={DesignTokens.colors.bgPrimary} />
            ) : (
              <>
                <Ionicons name="logo-google" size={20} color={DesignTokens.colors.brandGoogle} />
                <Text style={styles.googleBtnText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: DesignTokens.colors.bgPrimary,
  },
  container: {
    flex: 1,
    paddingHorizontal: DesignTokens.spacing.xxxl,
    justifyContent: 'space-between',
    paddingVertical: DesignTokens.spacing.xxxl,
  },
  heroSection: {
    alignItems: 'center',
    paddingTop: DesignTokens.spacing.xl,
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: DesignTokens.spacing.xl,
    shadowColor: DesignTokens.colors.accentCyan,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 10,
  },
  brandLogo: {
    width: 96,
    height: 96,
    borderRadius: DesignTokens.radii.modal,
    borderWidth: 1.5,
    borderColor: DesignTokens.colors.cyanBorderMedium,
  },
  brandTitle: {
    ...DesignTokens.typography.heroTitle,
    color: DesignTokens.colors.textPrimary,
  },
  featureCardsContainer: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.modal,
    padding: DesignTokens.spacing.xxl,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    gap: DesignTokens.spacing.card,
    marginVertical: DesignTokens.spacing.base,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.xl,
  },
  featureIconBadge: {
    width: 42,
    height: 42,
    borderRadius: DesignTokens.radii.lg,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderFocus,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: {
    ...DesignTokens.typography.bodyLg,
    color: DesignTokens.colors.textPrimary,
    letterSpacing: -0.2,
  },
  featureSubtitle: {
    ...DesignTokens.typography.screenSubtitle,
    lineHeight: 17,
    color: DesignTokens.colors.textMuted,
  },
  actionSection: {
    gap: DesignTokens.spacing.base,
    paddingBottom: DesignTokens.spacing.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.md,
    backgroundColor: DesignTokens.colors.dangerTint,
    paddingVertical: DesignTokens.spacing.compact,
    paddingHorizontal: DesignTokens.spacing.lg,
    borderRadius: DesignTokens.radii.base,
    borderWidth: 1,
    borderColor: DesignTokens.colors.dangerBorder,
  },
  errorText: {
    flex: 1,
    ...DesignTokens.typography.meta,
    color: DesignTokens.colors.accentRose,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: DesignTokens.spacing.base,
    backgroundColor: DesignTokens.colors.white,
    borderRadius: DesignTokens.radii.card,
    paddingVertical: DesignTokens.spacing.xl,
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  googleBtnText: {
    ...DesignTokens.typography.bodyLg,
    color: DesignTokens.colors.bgPrimary,
    letterSpacing: -0.2,
  },
  disclaimerText: {
    ...DesignTokens.typography.badge,
    fontWeight: DesignTokens.typography.weights.regular,
    lineHeight: 16,
    color: DesignTokens.colors.textDim,
    textAlign: 'center',
    paddingHorizontal: DesignTokens.spacing.md,
    marginTop: DesignTokens.spacing.xs,
  },
});
