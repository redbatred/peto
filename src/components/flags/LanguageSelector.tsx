import React, { useState } from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { useLanguageStore } from '@/i18n/languageStore';
import { languageMeta } from '@/i18n/languages';
import { Flag } from './Flag';
import { LanguagePickerModal } from './LanguagePickerModal';

type Variant = 'row' | 'compact';

interface LanguageSelectorProps {
  /**
   * 'row'     — full-width tappable row (flag + label + value + chevron) for
   *             settings/profile screens.
   * 'compact' — small rounded pill (flag + chevron) for headers, e.g. login.
   */
  variant?: Variant;
  style?: ViewStyle;
}

/**
 * Self-contained language switcher: renders a trigger and owns the picker modal.
 * Drop it anywhere a language change should be offered. Reads/writes the shared
 * language store, so every instance stays in sync.
 */
export const LanguageSelector: React.FC<LanguageSelectorProps> = ({ variant = 'row', style }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const current = languageMeta(language);
  const [open, setOpen] = useState(false);

  return (
    <>
      {variant === 'compact' ? (
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t('settings.chooseLanguage')}
          hitSlop={8}
          style={({ pressed }) => [
            styles.pill,
            {
              backgroundColor: pressed ? theme.colors.surface : theme.colors.card,
              borderColor: theme.colors.border,
              ...theme.shadows.sm,
            },
            style,
          ]}
        >
          <Flag code={current.code} size={22} />
          <AppText variant="label" style={{ marginLeft: 7, marginRight: 3 }}>
            {current.code.toUpperCase()}
          </AppText>
          <Feather name="chevron-down" size={14} color={theme.colors.textSecondary} />
        </Pressable>
      ) : (
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t('settings.chooseLanguage')}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: pressed ? theme.colors.surface : 'transparent' },
            style,
          ]}
        >
          <Flag code={current.code} size={28} />
          <AppText variant="body" style={{ flex: 1, marginLeft: 14 }}>
            {t('settings.language')}
          </AppText>
          <AppText variant="bodySm" color="secondary" style={{ marginRight: 6 }}>
            {current.nativeLabel}
          </AppText>
          <Feather name="chevron-right" size={18} color={theme.colors.textTertiary} />
        </Pressable>
      )}

      <LanguagePickerModal visible={open} onClose={() => setOpen(false)} />
    </>
  );
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
});
