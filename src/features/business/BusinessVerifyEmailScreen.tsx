import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { XIcon } from 'phosphor-react-native';
import { useTranslation } from 'react-i18next';

import { goBack } from '@/lib/goBack';
import { useTheme } from '@/theme';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import { AppText } from '@/components/typography/AppText';
import { EmailVerifyForm } from '@/features/profile/components/EmailVerifyForm';
import { useBusinessEmailVerification } from './hooks/useBusinessAccount';

export const BusinessVerifyEmailScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const email = useBusinessAuthStore((s) => s.businessUser?.email);
  const { requestCode, requesting, confirmCode, confirming, confirmError, confirmed } = useBusinessEmailVerification();

  useEffect(() => {
    if (confirmed) { const id = setTimeout(() => goBack(router), 1000); return () => clearTimeout(id); }
  }, [confirmed, router]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={[styles.header, { borderBottomColor: theme.colors.divider, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md }]}>
          <Pressable onPress={() => goBack(router)} accessibilityRole="button" accessibilityLabel={t('common.close')} style={[styles.closeBtn, { borderColor: theme.colors.border }]}>
            <XIcon size={18} color={theme.colors.textSecondary} />
          </Pressable>
          <AppText variant="h3">{t('settings.verifyEmail')}</AppText>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }} keyboardShouldPersistTaps="handled">
          <EmailVerifyForm
            email={email}
            onRequest={requestCode}
            onConfirm={confirmCode}
            requesting={requesting}
            confirming={confirming}
            confirmError={confirmError}
            confirmed={confirmed}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  closeBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerSpacer: { width: 36 },
});
