import React, { useEffect, useRef, useState } from 'react';
import { AppState, Modal, Pressable, StyleSheet, View } from 'react-native';
import * as Updates from 'expo-updates';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';

/**
 * Seamless OTA updates (EAS Update).
 *
 * expo-updates (with the default ON_LOAD policy) downloads an available update
 * in the background, then exposes `isUpdatePending` once it's ready to apply.
 * We watch that flag (instead of checkForUpdateAsync, which reports false once
 * the update is already downloading) so the box shows reliably, then apply it in
 * the SAME session, so no "kill the app twice". We also re-check on foreground so
 * updates published while the app is open get picked up.
 *
 * No-op in dev / Expo Go (Updates.isEnabled is false).
 */
export const OtaUpdater: React.FC = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const { isUpdatePending } = Updates.useUpdates();
  const [dismissed, setDismissed] = useState(false);
  const [applying, setApplying] = useState(false);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Proactively check for an update on launch and whenever the app returns to
  // the foreground. The download then flips `isUpdatePending` via the hook.
  useEffect(() => {
    if (!Updates.isEnabled) return;
    const check = async () => {
      try {
        const res = await Updates.checkForUpdateAsync();
        if (res.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // Best-effort; never break the app over an update check.
      }
    };
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => sub.remove();
  }, []);

  const show = Updates.isEnabled && isUpdatePending && !dismissed;

  const apply = async () => {
    if (autoTimer.current) clearTimeout(autoTimer.current);
    setApplying(true);
    try {
      await Updates.reloadAsync();
    } catch {
      setApplying(false);
    }
  };

  // Auto-apply a few seconds after the box appears (user can tap to go faster
  // or postpone). This is what makes updates feel automatic.
  useEffect(() => {
    if (!show) return;
    autoTimer.current = setTimeout(() => {
      void apply();
    }, 4000);
    return () => {
      if (autoTimer.current) clearTimeout(autoTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  if (!show) return null;

  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => setDismissed(true)}>
      <View style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.colors.card, borderRadius: theme.radii.xl, ...theme.shadows.lg },
          ]}
        >
          <View style={styles.iconWrap}>
            <Feather name="arrow-down-circle" size={30} color={theme.colors.primary} />
          </View>

          <AppText variant="h3" align="center" style={styles.title}>
            {t('misc.updateReady')}
          </AppText>
          <AppText variant="bodySm" color="secondary" align="center" style={styles.message}>
            {t('misc.updateReadyMessage')}
          </AppText>

          <PrimaryButton
            label={applying ? t('misc.updating') : t('misc.updateNow')}
            fullWidth
            loading={applying}
            onPress={apply}
            style={{ marginTop: 4 }}
          />

          {!applying ? (
            <Pressable onPress={() => setDismissed(true)} hitSlop={8} style={styles.later}>
              <AppText variant="bodySm" color="secondary">
                {t('misc.later')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 20,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    marginBottom: 8,
  },
  message: {
    marginBottom: 22,
    lineHeight: 20,
  },
  later: {
    paddingVertical: 12,
    marginTop: 4,
  },
});
