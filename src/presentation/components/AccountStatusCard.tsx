import React, { useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/presentation/stores/auth-store';
import { getSupabaseAuthService } from '@/infrastructure/auth/supabase-auth-service';
import { DesignTokens } from '@/constants/theme';

/**
 * Account Status & Google Sign-In Card.
 * Manages Google OAuth via Supabase while adhering to ADR 0006 (Hybrid Identity).
 * Designed according to frontend-design and Vercel design principles.
 */
export const AccountStatusCard: React.FC = () => {
  const {
    account,
    isAuthenticated,
    isLoading,
    error,
    signInWithGoogle,
    signOut,
    checkSession,
    setAccount,
  } = useAuthStore();

  const authService = getSupabaseAuthService();

  useEffect(() => {
    checkSession(authService);

    const unsubscribe = authService.onAuthStateChanged((userAccount) => {
      setAccount(userAccount);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleGoogleSignIn = async () => {
    try {
      const user = await signInWithGoogle(authService);
      if (user) {
        Alert.alert(
          'Google Account Connected',
          `Welcome back, ${user.getDisplayName()}! Your identity has been verified with Supabase.`
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign in failed';
      Alert.alert('Sign-In Error', msg);
    }
  };

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out of Google',
      'Are you sure you want to sign out? Your physical 1:1 hardware pair will remain in local SQLite.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await signOut(authService);
          },
        },
      ]
    );
  };

  return (
    <View style={styles.card}>
      {isAuthenticated && account ? (
        <View style={styles.authenticatedRow}>
          {/* Avatar / Initials */}
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitials}>{account.getInitials()}</Text>
          </View>

          {/* User Info */}
          <View style={styles.userInfoCol}>
            <View style={styles.nameRow}>
              <Text style={styles.userName} numberOfLines={1}>
                {account.getDisplayName()}
              </Text>
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={12} color={DesignTokens.colors.accentEmerald} />
                <Text style={styles.verifiedBadgeText}>Google Verified</Text>
              </View>
            </View>
            <Text style={styles.userEmail} numberOfLines={1}>
              {account.email}
            </Text>
          </View>

          {/* Sign Out Button */}
          <TouchableOpacity
            style={styles.signOutBtn}
            onPress={handleSignOut}
            activeOpacity={0.7}
            accessibilityLabel="Sign Out">
            <Ionicons name="log-out-outline" size={16} color={DesignTokens.colors.accentRose} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.unauthenticatedCol}>
          <View style={styles.unauthHeaderRow}>
            <View style={styles.gLogoCircle}>
              <Ionicons name="logo-google" size={18} color={DesignTokens.colors.brandGoogle} />
            </View>
            <View style={styles.unauthTextContainer}>
              <Text style={styles.cardTitle}>Google Account Identity</Text>
              <Text style={styles.cardSubtitle}>
                Authenticate via Supabase to authorize silent push sync & blind relay.
              </Text>
            </View>
          </View>

          {error && <Text style={styles.errorText}>{error}</Text>}

          <TouchableOpacity
            style={styles.googleBtn}
            onPress={handleGoogleSignIn}
            disabled={isLoading}
            activeOpacity={0.8}
            accessibilityLabel="Sign in with Google">
            {isLoading ? (
              <ActivityIndicator size="small" color={DesignTokens.colors.bgPrimary} />
            ) : (
              <>
                <Ionicons name="logo-google" size={18} color={DesignTokens.colors.bgPrimary} />
                <Text style={styles.googleBtnText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: DesignTokens.colors.bgCard,
    borderRadius: DesignTokens.radii.lg,
    padding: DesignTokens.spacing.xl,
    borderWidth: 1,
    borderColor: DesignTokens.colors.borderSubtle,
    marginBottom: DesignTokens.spacing.xl,
  },
  authenticatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.base,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.bgElevated,
    borderWidth: 1.5,
    borderColor: DesignTokens.colors.accentCyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    ...DesignTokens.typography.bodyLg,
    fontWeight: DesignTokens.typography.weights.bold,
    color: DesignTokens.colors.accentCyan,
  },
  userInfoCol: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.sm,
    flexWrap: 'wrap',
  },
  userName: {
    ...DesignTokens.typography.bodyBold,
    color: DesignTokens.colors.textPrimary,
    letterSpacing: -0.2,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: DesignTokens.colors.emeraldTint,
    paddingVertical: DesignTokens.spacing.xxs,
    paddingHorizontal: DesignTokens.spacing.sm,
    borderRadius: DesignTokens.radii.full,
    borderWidth: 1,
    borderColor: DesignTokens.colors.emeraldBorder,
  },
  verifiedBadgeText: {
    ...DesignTokens.typography.micro,
    color: DesignTokens.colors.accentEmerald,
  },
  userEmail: {
    ...DesignTokens.typography.screenSubtitle,
    color: DesignTokens.colors.textSecondary,
    marginTop: DesignTokens.spacing.xxs,
  },
  signOutBtn: {
    padding: DesignTokens.spacing.md,
    borderRadius: DesignTokens.radii.sm,
    backgroundColor: DesignTokens.colors.dangerTint,
    borderWidth: 1,
    borderColor: DesignTokens.colors.dangerBorder,
  },
  unauthenticatedCol: {
    gap: DesignTokens.spacing.base,
  },
  unauthHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: DesignTokens.spacing.base,
  },
  gLogoCircle: {
    width: 38,
    height: 38,
    borderRadius: DesignTokens.radii.full,
    backgroundColor: DesignTokens.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: DesignTokens.colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  unauthTextContainer: {
    flex: 1,
  },
  cardTitle: {
    ...DesignTokens.typography.bodyBold,
    color: DesignTokens.colors.textPrimary,
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    ...DesignTokens.typography.screenSubtitle,
    color: DesignTokens.colors.textSecondary,
    marginTop: DesignTokens.spacing.xxs,
    lineHeight: 16,
  },
  errorText: {
    ...DesignTokens.typography.screenSubtitle,
    color: DesignTokens.colors.accentRose,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: DesignTokens.colors.white,
    borderRadius: DesignTokens.radii.md,
    paddingVertical: DesignTokens.spacing.base,
    gap: DesignTokens.spacing.md,
    shadowColor: DesignTokens.colors.white,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  googleBtnText: {
    ...DesignTokens.typography.button,
    color: DesignTokens.colors.bgPrimary,
    letterSpacing: -0.2,
  },
});
