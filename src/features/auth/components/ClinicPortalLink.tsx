import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/typography/AppText';
import { useTheme } from '@/theme';

/**
 * A dedicated, clearly-labelled entry to the business (clinic / groomer) path,
 * shown on the consumer auth screens. Two-sided marketplaces keep the provider
 * route visible but secondary so businesses never funnel through the consumer
 * social-login by accident, while pet owners keep a friction-free primary flow.
 *
 * Routes to business sign-up; returning clinics can sign in from there (or via
 * the unified email/password form, which already routes business accounts to
 * the business app).
 */
export const ClinicPortalLink: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();

  return (
    <Pressable
      onPress={() => router.push('/business-sign-up' as never)}
      accessibilityRole="link"
      accessibilityLabel={`${t('auth.clinicPrompt')} ${t('auth.clinicPortalCta')}`}
      hitSlop={6}
      style={({ pressed }) => [
        styles.row,
        {
          borderColor: theme.colors.border,
          backgroundColor: pressed ? theme.colors.surface : 'transparent',
        },
      ]}
    >
      <Feather name="briefcase" size={15} color={theme.colors.info} />
      <View style={styles.textWrap}>
        <AppText variant="bodySm" color="secondary">
          {t('auth.clinicPrompt')}{' '}
          <AppText variant="bodySm" style={{ color: theme.colors.info, fontWeight: '600' }}>
            {t('auth.clinicPortalCta')}
          </AppText>
        </AppText>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 14,
  },
  textWrap: { flexShrink: 1 },
});
