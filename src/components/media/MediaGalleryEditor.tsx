import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { usePickMedia } from '@/hooks/usePickMedia';
import { MediaThumb } from './MediaThumb';
import type { ClinicMedia } from '@/types';

interface MediaGalleryEditorProps {
  items: ClinicMedia[];
  onChange: (items: ClinicMedia[]) => void;
  /** Uploads a local file and returns its public URL. */
  upload: (localUri: string, mediaType: 'image' | 'video') => Promise<string>;
  max?: number;
  size?: number;
}

/**
 * Reusable add/remove media editor: a horizontal row of thumbnails plus an
 * "Add" tile that picks a photo/video, uploads it, and appends it. Used for the
 * clinic gallery and per-service media.
 */
export const MediaGalleryEditor: React.FC<MediaGalleryEditorProps> = ({
  items,
  onChange,
  upload,
  max = 20,
  size = 92,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const pickMedia = usePickMedia();
  const [uploading, setUploading] = useState(false);

  const handleAdd = async () => {
    if (uploading || items.length >= max) return;
    const picked = await pickMedia();
    if (!picked) return;
    setUploading(true);
    try {
      const url = await upload(picked.uri, picked.mediaType);
      onChange([...items, { url, type: picked.mediaType }]);
    } finally {
      setUploading(false);
    }
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {items.map((m, i) => (
        <MediaThumb
          key={`${m.url}-${i}`}
          item={m}
          size={size}
          onRemove={() => onChange(items.filter((_, idx) => idx !== i))}
        />
      ))}

      {items.length < max ? (
        <Pressable
          onPress={handleAdd}
          disabled={uploading}
          accessibilityRole="button"
          accessibilityLabel={t('common.add')}
          style={[
            styles.addTile,
            { width: size, height: size, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
          ]}
        >
          {uploading ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : (
            <>
              <Feather name="plus" size={22} color={theme.colors.primary} />
              <AppText variant="caption" color="secondary" style={{ marginTop: 2 }}>{t('common.add')}</AppText>
            </>
          )}
        </Pressable>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: { gap: 10, alignItems: 'center', paddingVertical: 2 },
  addTile: {
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
