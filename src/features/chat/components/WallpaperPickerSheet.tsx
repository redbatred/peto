import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { useChatWallpaper } from '@/store/chatWallpaperStore';
import { WALLPAPER_PRESETS, type WallpaperPreset } from '../wallpapers';
import { DoodleField } from './DoodleField';
import { WallpaperGradient } from './WallpaperGradient';

const SW = 58; // swatch width
const SH = 78; // swatch height

interface Props {
  onClose: () => void;
  /** Open the system photo picker to choose a custom wallpaper. */
  onPickPhoto: () => void;
}

/** Visual wallpaper picker: tap a doodle theme or choose your own photo. */
export const WallpaperPickerSheet: React.FC<Props> = ({ onClose, onPickPhoto }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const presetId = useChatWallpaper((s) => s.presetId);
  const customUri = useChatWallpaper((s) => s.customUri);
  const setPreset = useChatWallpaper((s) => s.setPreset);

  const selectPreset = (p: WallpaperPreset) => {
    setPreset(p.id);
    onClose();
  };

  return (
    <BottomSheet onClose={onClose}>
      <AppText variant="h4" align="center">{t('chat.wallpaperTitle')}</AppText>
      <AppText variant="bodySm" color="secondary" align="center" style={styles.subtitle}>
        {t('chat.wallpaperSubtitle')}
      </AppText>

      <View style={styles.grid}>
        {/* Your own photo */}
        <Pressable onPress={onPickPhoto} style={styles.swatchWrap} accessibilityRole="button" accessibilityLabel={t('chat.choosePhotoWallpaper')}>
          <View
            style={[
              styles.swatch,
              { backgroundColor: theme.colors.surface, borderColor: customUri ? theme.colors.primary : theme.colors.border, borderWidth: customUri ? 2 : 1 },
              styles.photoSwatch,
            ]}
          >
            <Feather name="image" size={26} color={theme.colors.primary} />
            {customUri ? (
              <View style={[styles.check, { backgroundColor: theme.colors.primary }]}>
                <Feather name="check" size={12} color="#fff" />
              </View>
            ) : null}
          </View>
          <AppText variant="caption" align="center" numberOfLines={1} style={styles.label}>{t('chat.photo')}</AppText>
        </Pressable>

        {WALLPAPER_PRESETS.map((p) => {
          const isDefault = p.id === 'default';
          const bg = isDefault ? theme.colors.background : p.background ?? theme.colors.background;
          const color = isDefault ? theme.colors.textPrimary : p.doodleColor!;
          const opacity = isDefault ? (theme.mode === 'dark' ? 0.08 : 0.07) : (p.doodleOpacity ?? 0.1) + 0.02;
          const selected = !customUri && (presetId || 'default') === p.id;
          return (
            <Pressable key={p.id} onPress={() => selectPreset(p)} style={styles.swatchWrap} accessibilityRole="button" accessibilityLabel={t('chat.wallpaperOption', { name: p.label })}>
              <View
                style={[
                  styles.swatch,
                  { backgroundColor: bg, borderColor: selected ? theme.colors.primary : theme.colors.border, borderWidth: selected ? 2 : 1 },
                ]}
              >
                {p.gradient ? (
                  <WallpaperGradient width={SW} height={SH} colors={p.gradient} gradId={`sw-${p.id}`} />
                ) : null}
                <DoodleField width={SW} height={SH} color={color} opacity={opacity} tile={24} iconSize={11} />
                {selected ? (
                  <View style={[styles.check, { backgroundColor: theme.colors.primary }]}>
                    <Feather name="check" size={12} color="#fff" />
                  </View>
                ) : null}
              </View>
              <AppText variant="caption" align="center" numberOfLines={1} style={styles.label}>{p.label}</AppText>
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  subtitle: { marginTop: 2, marginBottom: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  swatchWrap: { width: SW },
  swatch: {
    width: SW,
    height: SH,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoSwatch: { alignItems: 'center', justifyContent: 'center' },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { marginTop: 5 },
});
