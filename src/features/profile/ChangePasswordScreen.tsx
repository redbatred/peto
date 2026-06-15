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
import { TextInputField } from '@/components/inputs/TextInputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { useChangePassword } from './hooks/useChangePassword';

export const ChangePasswordScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const { changePassword, isPending, error: serverError } = useChangePassword();

  const submit = () => {
    setLocalError(null);
    if (!current) { setLocalError(t('settings.currentPasswordRequired')); return; }
    if (next.length < 8) { setLocalError(t('misc.passwordMinLength')); return; }
    if (next !== confirm) { setLocalError(t('settings.passwordsDoNotMatch')); return; }
    if (next === current) { setLocalError(t('settings.newPasswordSameAsOld')); return; }
    changePassword(
      { currentPassword: current, newPassword: next },
      { onSuccess: () => { setDone(true); setTimeout(() => goBack(router), 1100); } },
    );
  };

  const error = localError ?? serverError;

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

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TextInputField
            label={t('settings.currentPassword')}
            leftIcon="lock"
            value={current}
            onChangeText={(v) => { setCurrent(v); setLocalError(null); }}
            secureTextEntry={!show}
            autoCapitalize="none"
            returnKeyType="next"
            style={{ marginBottom: 12 }}
          />
          <TextInputField
            label={t('misc.newPassword')}
            leftIcon="lock"
            rightIcon={show ? 'eye' : 'eye-off'}
            onRightIconPress={() => setShow((v) => !v)}
            value={next}
            onChangeText={(v) => { setNext(v); setLocalError(null); }}
            secureTextEntry={!show}
            autoComplete="new-password"
            autoCapitalize="none"
            returnKeyType="next"
            style={{ marginBottom: 12 }}
          />
          <TextInputField
            label={t('settings.confirmNewPassword')}
            leftIcon="lock"
            value={confirm}
            onChangeText={(v) => { setConfirm(v); setLocalError(null); }}
            secureTextEntry={!show}
            autoComplete="new-password"
            autoCapitalize="none"
            returnKeyType="done"
            onSubmitEditing={submit}
          />

          {error ? (
            <AppText variant="bodySm" style={{ color: theme.colors.danger, marginTop: 12 }}>{error}</AppText>
          ) : null}
          {done ? (
            <AppText variant="bodySm" style={{ color: theme.colors.success, marginTop: 12 }}>{t('settings.passwordChanged')}</AppText>
          ) : null}

          <PrimaryButton
            label={t('settings.changePassword')}
            fullWidth
            loading={isPending}
            disabled={done}
            onPress={submit}
            style={{ marginTop: 24 }}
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
