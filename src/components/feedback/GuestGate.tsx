import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { AppText } from '@/components/typography/AppText';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';

interface GuestGateProps {
  /** Header title (matches the tab the guest is on). */
  title: string;
  /** Big headline in the body. */
  headline: string;
  /** Supporting sentence under the headline. */
  message: string;
  /** Feather icon shown in the badge. */
  icon?: keyof typeof Feather.glyphMap;
}

/**
 * Shown in place of an authed tab when the user is browsing as a guest.
 * Replaces the generic "something went wrong" error (caused by 401s on
 * account-only data) with a friendly invitation to sign in.
 */
export const GuestGate: React.FC<GuestGateProps> = ({
  title,
  headline,
  message,
  icon = 'lock',
}) => {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <ScreenContainer padded={false}>
      <Header title={title} style={{ paddingHorizontal: theme.spacing.lg }} />
      <View style={styles.body}>
        <View
          style={[
            styles.iconWrap,
            { borderRadius: theme.radii.xxl },
          ]}
        >
          <Feather name={icon} size={30} color={theme.colors.primary} />
        </View>

        <AppText variant="h3" align="center" style={styles.headline}>
          {headline}
        </AppText>
        <AppText variant="body" color="secondary" align="center" style={styles.message}>
          {message}
        </AppText>

        <View style={styles.actions}>
          <PrimaryButton
            label={t('misc.signInOrSignUp')}
            fullWidth
            onPress={() => router.push('/sign-in' as never)}
          />
        </View>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 48,
  },
  iconWrap: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headline: { marginTop: 20 },
  message: { marginTop: 8, lineHeight: 22 },
  actions: { marginTop: 28, width: '100%', maxWidth: 320 },
});
