import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { useLanguageStore } from '@/i18n/languageStore';
import { LANGUAGES, languageMeta } from '@/i18n/languages';
import { syncAccountLocale } from '@/lib/syncLocale';
import { Flag } from './Flag';

interface LanguagePickerModalProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Shared language chooser sheet: a flag list that writes straight to the
 * language store and closes. Used by every LanguageSelector variant so the
 * picker looks and behaves identically across the app.
 */
export const LanguagePickerModal: React.FC<LanguagePickerModalProps> = ({ visible, onClose }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const current = languageMeta(language);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.overlay, { backgroundColor: theme.colors.overlay }]} onPress={onClose}>
        <Pressable style={[styles.card, { backgroundColor: theme.colors.card, ...theme.shadows.lg }]}>
          <AppText variant="h3" align="center" style={{ marginBottom: 4 }}>
            {t('settings.chooseLanguage')}
          </AppText>
          <ScrollView style={{ marginTop: 12 }} showsVerticalScrollIndicator={false}>
            {LANGUAGES.map((lang) => {
              const selected = current.code === lang.code;
              return (
                <Pressable
                  key={lang.code}
                  onPress={() => {
                    setLanguage(lang.code);
                    syncAccountLocale(lang.code);
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.row,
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
                  <Flag code={lang.code} size={30} />
                  <View style={{ flex: 1 }}>
                    <AppText variant="body" color={selected ? 'brand' : 'primary'}>
                      {lang.nativeLabel}
                    </AppText>
                    <AppText variant="caption" color="secondary">
                      {lang.englishLabel}
                    </AppText>
                  </View>
                  {selected ? <Feather name="check" size={18} color={theme.colors.primary} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '78%',
    borderRadius: 20,
    padding: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
});
