import React from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { uploadAvatar } from '@/lib/uploadPetPhoto';
import { usePickImage } from '@/hooks/usePickImage';

interface ProfilePhotoFieldProps {
  uri?: string | null;
  fullName?: string;
  onChange: (uri: string) => void;
}

const SIZE = 96;
const BADGE = 28;

/** Circular profile-photo picker with initials fallback; uploads on pick. */
export const ProfilePhotoField: React.FC<ProfilePhotoFieldProps> = ({ uri, fullName = '', onChange }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const pickImage = usePickImage();
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const initials = fullName
    .split(' ')
    .map((n) => n[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handlePress = async () => {
    setError(null);
    const localUri = await pickImage();
    if (!localUri) return;

    setUploading(true);
    try {
      const url = await uploadAvatar(localUri);
      onChange(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('misc.uploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Pressable onPress={handlePress} disabled={uploading} accessibilityRole="button" accessibilityLabel={t('misc.changeProfilePhoto')} style={styles.container}>
        <View style={[styles.inner, { borderRadius: theme.radii.pill, backgroundColor: theme.colors.primary }]}>
          {uri ? (
            <Image source={{ uri }} style={styles.inner} />
          ) : (
            <AppText variant="h2" style={{ color: theme.colors.textInverse }}>{initials || '?'}</AppText>
          )}
          {uploading ? (
            <View style={[styles.overlay, { borderRadius: theme.radii.pill }]}>
              <ActivityIndicator color="#fff" />
            </View>
          ) : null}
        </View>
        {!uploading ? (
          <View style={[styles.badge, { backgroundColor: theme.colors.primary, borderColor: theme.colors.background, borderRadius: theme.radii.pill }]}>
            <Feather name="camera" size={13} color="#fff" />
          </View>
        ) : null}
      </Pressable>

      <AppText variant="bodySm" color="secondary" style={{ marginTop: 8 }}>
        {uri ? t('misc.tapToChangePhoto') : t('misc.tapToAddPhoto')}
      </AppText>
      {error ? (
        <AppText variant="caption" style={{ color: theme.colors.danger, textAlign: 'center', marginTop: 2 }}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  container: { width: SIZE, height: SIZE },
  inner: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  badge: {
    position: 'absolute', bottom: 0, right: 0,
    width: BADGE, height: BADGE, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
});
