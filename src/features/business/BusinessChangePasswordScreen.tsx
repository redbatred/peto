import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { XIcon } from 'phosphor-react-native';
import { useTranslation } from 'react-i18next';

import { goBack } from '@/lib/goBack';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { PasswordChangeForm } from '@/features/profile/components/PasswordChangeForm';
import { useBusinessChangePassword } from './hooks/useBusinessAccount';

export const BusinessChangePasswordScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { changePassword, isPending, error } = useBusinessChangePassword();
  const [done, setDone] = useState(false);

  const submit = (currentPassword: string, newPassword: string) => {
    changePassword(
      { currentPassword, newPassword },
      { onSuccess: () => { setDone(true); setTimeout(() => goBack(router), 1100); } },
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={[styles.header, { borderBottomColor: theme.colors.divider, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md }]}>
          <Pressable onPress={() => goBack(router)} accessibilityRole="button" accessibilityLabel={t('common.close')} style={[styles.closeBtn, { borderColor: theme.colors.border }]}>
            <XIcon size={18} color={theme.colors.textSecondary} />
          </Pressable>
          <AppText variant="h3">{t('settings.changePassword')}</AppText>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <PasswordChangeForm onSubmit={submit} isPending={isPending} serverError={error} done={done} />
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
