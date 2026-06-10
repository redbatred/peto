import React from 'react';
import { goBack } from '@/lib/goBack';
import { Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import {
  UserCircleIcon,
  BellSimpleIcon,
  ShieldCheckIcon,
  QuestionIcon,
  FileTextIcon,
  InfoIcon,
  SignOutIcon,
  TranslateIcon,
} from 'phosphor-react-native';
import { useTranslation } from 'react-i18next';
import { useLanguageStore } from '@/i18n/languageStore';
import { LANGUAGES, languageMeta } from '@/i18n/languages';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { ProfileFooterScene } from '@/components/decor/ProfileFooterScene';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { useTheme, useThemeController } from '@/theme';
import type { ThemePreference } from '@/theme/ThemeProvider';
import { useAuthStore } from '@/store/authStore';
import { useDeleteAccount } from '@/features/profile/hooks/useDeleteAccount';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { DangerButton } from '@/components/buttons/DangerButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { api } from '@/lib/apiClient';
import { APP_VERSION_LABEL } from '@/lib/appInfo';
import { registerPushNotifications } from '@/lib/registerPushNotifications';
import { getPushTokenRef, setPushTokenRef } from '@/lib/pushTokenRef';

// ── Theme chip options ────────────────────────────────────────────────────────

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'light',  label: 'Light'  },
  { value: 'system', label: 'System' },
  { value: 'dark',   label: 'Dark'   },
];

// ── Local sub-components ──────────────────────────────────────────────────────

interface SettingRowProps {
  icon: React.ReactNode;
  label: string;
  value?: string;
  rightElement?: React.ReactNode;
  onPress?: () => void;
  last?: boolean;
}

const SettingRow: React.FC<SettingRowProps> = ({
  icon,
  label,
  value,
  rightElement,
  onPress,
  last = false,
}) => {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.settingRow,
        !last && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: theme.colors.divider,
        },
        pressed && onPress ? { backgroundColor: theme.colors.surface } : undefined,
      ]}
    >
      <View style={styles.iconBox}>
        {icon}
      </View>
      <AppText variant="body" style={styles.rowLabel}>
        {label}
      </AppText>
      {value ? (
        <AppText variant="bodySm" color="secondary" style={styles.rowValue}>
          {value}
        </AppText>
      ) : null}
      {rightElement !== undefined ? (
        rightElement
      ) : (
        <Feather name="chevron-right" size={16} color={theme.colors.textTertiary} />
      )}
    </Pressable>
  );
};

// ── Screen ────────────────────────────────────────────────────────────────────

interface SettingsScreenProps {
  /** When shown as a bottom-tab (Profile), hide the back arrow. */
  asTab?: boolean;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ asTab = false }) => {
  const theme = useTheme();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { language, setLanguage } = useLanguageStore();
  const currentLang = languageMeta(language ?? i18n.language);
  const [langModal, setLangModal] = React.useState(false);
  const { preference, setPreference } = useThemeController();
  const [notifEnabled, setNotifEnabled] = React.useState(false);

  React.useEffect(() => {
    Notifications.getPermissionsAsync().then(({ status }) => {
      setNotifEnabled(status === 'granted');
    });
  }, []);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const user       = useAuthStore((s) => s.user);
  const isGuest    = useAuthStore((s) => s.isGuest);
  const queryClient = useQueryClient();
  const { deleteAccount, isPending: deleting, error: deleteError } = useDeleteAccount();
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const handleSignOut = async () => {
    const token = (await import('@/lib/pushTokenRef')).getPushTokenRef();
    if (token) {
      try { await (await import('@/lib/apiClient')).api.post('/push-tokens/unregister', { token }); }
      catch { /* best-effort */ }
    }
    clearAuth();
    // Stop any in-flight/polling queries and drop this session's cached data.
    queryClient.clear();
    router.replace('/sign-in');
  };

  const initials = (user?.fullName ?? '')
    .split(' ')
    .map((n) => n[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  // ── ChipRow for theme ──────────────────────────────────────────────────────

  const ThemeChipRow = () => (
    <View style={styles.chipRow}>
      {THEME_OPTIONS.map((opt) => {
        const active = preference === opt.value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => setPreference(opt.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[
              styles.chip,
              {
                backgroundColor: active
                  ? theme.colors.primary
                  : theme.colors.surface,
                borderColor: active
                  ? theme.colors.primary
                  : theme.colors.border,
                borderRadius: theme.radii.lg,
              },
            ]}
          >
            <AppText
              variant="bodySm"
              style={{
                color: active
                  ? theme.colors.textOnPrimary
                  : theme.colors.textPrimary,
                fontWeight: '600',
              }}
            >
              {t(
                opt.value === 'light'
                  ? 'settings.themeLight'
                  : opt.value === 'dark'
                    ? 'settings.themeDark'
                    : 'settings.themeSystem',
              )}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <ScreenContainer padded={false}>
      {/* Header */}
      <Animated.View entering={FadeInDown.delay(0).duration(400).springify()}>
        <Header
          title={t('settings.title')}
          onBack={asTab ? undefined : () => goBack(router)}
          style={{ paddingHorizontal: theme.spacing.lg }}
        />
      </Animated.View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingHorizontal: theme.spacing.lg },
        ]}
      >
        {/* ── Account ─────────────────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.delay(60).duration(350).springify()}
          style={styles.section}
        >
          <AppText variant="label" color="secondary" style={styles.sectionLabel}>
            {t('settings.account').toUpperCase()}
          </AppText>

          {isGuest ? (
            /* Guest: invite to sign in instead of showing an empty profile */
            <Card padded>
              <View style={styles.accountHero}>
                <View
                  style={[
                    styles.accountAvatar,
                    { borderRadius: theme.radii.pill },
                  ]}
                >
                  <UserCircleIcon size={34} color={theme.colors.primary} weight="regular" />
                </View>
                <AppText variant="h3" align="center">
                  {t('misc.guestBrowsing')}
                </AppText>
                <AppText variant="bodySm" color="secondary" align="center" style={{ marginTop: 4 }}>
                  {t('misc.guestSignInPrompt')}
                </AppText>
                <View style={{ marginTop: 16, width: '100%' }}>
                  <PrimaryButton
                    label={t('misc.signInOrSignUp')}
                    fullWidth
                    onPress={() => router.replace('/sign-in')}
                  />
                </View>
              </View>
            </Card>
          ) : (
            <>
              {/* User identity card */}
              <Card padded>
                <View style={styles.accountHero}>
                  <View
                    style={[
                      styles.accountAvatar,
                      {
                        backgroundColor: theme.colors.primary,
                        borderRadius: theme.radii.pill,
                        overflow: 'hidden',
                      },
                    ]}
                  >
                    {user?.avatarUrl ? (
                      <Image source={{ uri: user.avatarUrl }} style={StyleSheet.absoluteFill} />
                    ) : (
                      <AppText variant="h2" style={{ color: theme.colors.textInverse }}>
                        {initials}
                      </AppText>
                    )}
                  </View>
                  <AppText variant="h3" align="center">
                    {user?.fullName ?? ''}
                  </AppText>
                  <AppText variant="bodySm" color="secondary" align="center">
                    {user?.email ?? ''}
                  </AppText>
                </View>
              </Card>

              <View style={{ marginTop: 12 }}>
                <Card padded={false}>
                  <SettingRow
                    icon={
                      <UserCircleIcon
                        size={18}
                        color={theme.colors.primary}
                        weight="regular"
                      />
                    }
                    label={t('misc.editProfile')}
                    onPress={() => router.push('/edit-profile')}
                    last
                  />
                </Card>
              </View>
            </>
          )}
        </Animated.View>

        {/* ── Appearance ──────────────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.delay(120).duration(350).springify()}
          style={styles.section}
        >
          <AppText variant="label" color="secondary" style={styles.sectionLabel}>
            {t('settings.appearance').toUpperCase()}
          </AppText>
          <Card padded>
            <AppText variant="body" style={{ marginBottom: 12 }}>
              {t('settings.appearance')}
            </AppText>
            <ThemeChipRow />
          </Card>
        </Animated.View>

        {/* ── Language ─────────────────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.delay(150).duration(350).springify()}
          style={styles.section}
        >
          <AppText variant="label" color="secondary" style={styles.sectionLabel}>
            {t('settings.language').toUpperCase()}
          </AppText>
          <Card padded={false}>
            <SettingRow
              icon={<TranslateIcon size={18} color={theme.colors.primary} weight="regular" />}
              label={t('settings.language')}
              value={`${currentLang.flag}  ${currentLang.nativeLabel}`}
              onPress={() => setLangModal(true)}
              last
            />
          </Card>
        </Animated.View>

        {/* ── Notifications ────────────────────────────────────────────── */}
        {!isGuest && (
        <Animated.View
          entering={FadeInDown.delay(180).duration(350).springify()}
          style={styles.section}
        >
          <AppText variant="label" color="secondary" style={styles.sectionLabel}>
            {t('settings.notifications').toUpperCase()}
          </AppText>
          <Card padded={false}>
            <SettingRow
              icon={
                <BellSimpleIcon
                  size={18}
                  color={theme.colors.primary}
                  weight="regular"
                />
              }
              label={t('misc.pushNotifications')}
              rightElement={
                <Switch
                  value={notifEnabled}
                  onValueChange={async (enabled) => {
                    if (enabled) {
                      const token = await registerPushNotifications();
                      if (token) {
                        setPushTokenRef(token);
                        await api.post('/push-tokens', { token });
                        setNotifEnabled(true);
                      }
                      // permission denied - leave toggle off
                    } else {
                      const token = getPushTokenRef();
                      if (token) {
                        try { await api.post('/push-tokens/unregister', { token }); } catch { /* best-effort */ }
                        setPushTokenRef(null);
                      }
                      setNotifEnabled(false);
                    }
                  }}
                  trackColor={{
                    true: theme.colors.primary,
                    false: theme.colors.border,
                  }}
                  thumbColor="#ffffff"
                />
              }
              last
            />
          </Card>
        </Animated.View>
        )}

        {/* ── Support ─────────────────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.delay(240).duration(350).springify()}
          style={styles.section}
        >
          <AppText variant="label" color="secondary" style={styles.sectionLabel}>
            {t('misc.support').toUpperCase()}
          </AppText>
          <Card padded={false}>
            <SettingRow
              icon={
                <ShieldCheckIcon
                  size={18}
                  color={theme.colors.primary}
                  weight="regular"
                />
              }
              label={t('settings.privacy')}
              onPress={() => router.push('/legal?doc=privacy' as never)}
            />
            <SettingRow
              icon={
                <FileTextIcon
                  size={18}
                  color={theme.colors.primary}
                  weight="regular"
                />
              }
              label={t('settings.terms')}
              onPress={() => router.push('/legal?doc=terms' as never)}
            />
            <SettingRow
              icon={
                <QuestionIcon
                  size={18}
                  color={theme.colors.primary}
                  weight="regular"
                />
              }
              label={t('misc.contactSupport')}
              onPress={() => Linking.openURL('mailto:support@peto.app')}
            />
            <SettingRow
              icon={
                <InfoIcon
                  size={18}
                  color={theme.colors.primary}
                  weight="regular"
                />
              }
              label={t('settings.about')}
              value={APP_VERSION_LABEL}
              last
            />
          </Card>
        </Animated.View>

        {/* ── Sign Out ─────────────────────────────────────────────────── */}
        {!isGuest && (
        <Animated.View
          entering={FadeInDown.delay(300).duration(350).springify()}
          style={styles.section}
        >
          <Card padded={false}>
            <Pressable
              onPress={handleSignOut}
              style={({ pressed }) => [
                styles.settingRow,
                pressed ? { backgroundColor: theme.colors.dangerSoft } : undefined,
              ]}
            >
              <View style={styles.iconBox}>
                <SignOutIcon size={18} color={theme.colors.danger} weight="regular" />
              </View>
              <AppText variant="body" style={[styles.rowLabel, { color: theme.colors.danger }]}>
                {t('misc.signOut')}
              </AppText>
            </Pressable>
          </Card>
        </Animated.View>
        )}

        {/* ── Delete Account (store-policy requirement) ──────────────────── */}
        {!isGuest && (
        <Animated.View
          entering={FadeInDown.delay(350).duration(350).springify()}
          style={styles.section}
        >
          <Pressable onPress={() => setConfirmDelete(true)} accessibilityRole="button">
            <AppText variant="bodySm" align="center" style={{ color: theme.colors.danger }}>
              {t('settings.deleteAccount')}
            </AppText>
          </Pressable>
        </Animated.View>
        )}

        {/* Decorative scene at the very bottom of the page */}
        <ProfileFooterScene marginTop={-100} />
      </ScrollView>

      {/* ── Language picker ──────────────────────────────────────────────── */}
      <Modal visible={langModal} transparent animationType="fade" onRequestClose={() => setLangModal(false)}>
        <Pressable style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]} onPress={() => setLangModal(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: theme.colors.card, ...theme.shadows.lg }]}>
            <AppText variant="h3" align="center" style={{ marginBottom: 4 }}>
              {t('settings.chooseLanguage')}
            </AppText>
            <View style={{ marginTop: 12 }}>
              {LANGUAGES.map((lang) => {
                const selected = currentLang.code === lang.code;
                return (
                  <Pressable
                    key={lang.code}
                    onPress={() => {
                      setLanguage(lang.code);
                      setLangModal(false);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.langRow,
                      {
                        backgroundColor: selected
                          ? theme.colors.primarySoft
                          : pressed
                            ? theme.colors.surface
                            : 'transparent',
                        borderRadius: theme.radii.md,
                      },
                    ]}
                  >
                    <AppText style={styles.langFlag}>{lang.flag}</AppText>
                    <View style={{ flex: 1 }}>
                      <AppText variant="body" color={selected ? 'brand' : 'primary'}>
                        {lang.nativeLabel}
                      </AppText>
                      <AppText variant="caption" color="secondary">
                        {lang.englishLabel}
                      </AppText>
                    </View>
                    {selected ? (
                      <Feather name="check" size={18} color={theme.colors.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Delete confirmation ──────────────────────────────────────────── */}
      <Modal visible={confirmDelete} transparent animationType="fade" onRequestClose={() => setConfirmDelete(false)}>
        <Pressable style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]} onPress={() => (deleting ? null : setConfirmDelete(false))}>
          <Pressable style={[styles.modalCard, { backgroundColor: theme.colors.card, ...theme.shadows.lg }]}>
            <AppText variant="h3" align="center">{t('misc.deleteAccountConfirmTitle')}</AppText>
            <AppText variant="bodySm" color="secondary" align="center" style={{ marginTop: 8 }}>
              {t('misc.deleteAccountConfirmBody')}
            </AppText>
            {deleteError ? (
              <AppText variant="caption" align="center" style={{ color: theme.colors.danger, marginTop: 8 }}>
                {deleteError}
              </AppText>
            ) : null}
            <View style={{ marginTop: 20, gap: 10 }}>
              <DangerButton label={t('settings.deleteAccount')} fullWidth loading={deleting} onPress={() => deleteAccount()} />
              <SecondaryButton label={t('common.cancel')} fullWidth disabled={deleting} onPress={() => setConfirmDelete(false)} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScreenContainer>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: 40,
    gap: 24,
    paddingTop: 32,
  },
  modalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  langFlag: {
    fontSize: 22,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 20,
    padding: 24,
  },
  section: {
    gap: 0,
  },
  sectionLabel: {
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  accountHero: {
    alignItems: 'center',
    paddingVertical: 8,
    gap: 8,
  },
  accountAvatar: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 12,
  },
  iconBox: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    flex: 1,
  },
  rowValue: {
    marginRight: 8,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderWidth: 1,
  },
});
