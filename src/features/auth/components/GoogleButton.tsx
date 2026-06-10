import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/typography/AppText';
import { useTheme } from '@/theme';

interface GoogleButtonProps {
  onPress?: () => void;
  label?: string;
  loading?: boolean;
  disabled?: boolean;
}

/**
 * Shared "Continue with Google" button used by the sign-in and sign-up screens.
 * Theme-aware: surface and border follow the active theme so it reads correctly
 * in both light and dark mode.
 */
export const GoogleButton: React.FC<GoogleButtonProps> = ({
  onPress,
  label,
  loading = false,
  disabled = false,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const resolvedLabel = label ?? t('misc.continueWithGoogle');
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={resolvedLabel}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        {
          borderColor: theme.colors.border,
          backgroundColor: pressed ? theme.colors.surface : theme.colors.card,
          opacity: isDisabled ? 0.6 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={theme.colors.textSecondary} />
      ) : (
        <>
          <View style={[styles.logo, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
            <AppText style={styles.logoText}>G</AppText>
          </View>
          <AppText variant="body" style={styles.label}>
            {resolvedLabel}
          </AppText>
        </>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  logo: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  logoText: { color: '#4285F4', fontSize: 15, fontWeight: '700', lineHeight: 18 },
  label: { fontWeight: '600' },
});
