import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { uploadPetPhoto } from '@/lib/uploadPetPhoto';
import { usePickImage } from '@/hooks/usePickImage';

interface PetPhotoFieldProps {
  uri?: string;
  petName?: string;
  onChange: (uri: string) => void;
}

export const PetPhotoField: React.FC<PetPhotoFieldProps> = ({
  uri,
  petName = '',
  onChange,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const pickImage = usePickImage();
  const [uploading, setUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  const handlePress = async () => {
    setUploadError(null);
    const localUri = await pickImage();
    if (!localUri) return;

    setUploading(true);
    try {
      const url = await uploadPetPhoto(localUri);
      onChange(url);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('pets.uploadFailed');
      setUploadError(msg);
    } finally {
      setUploading(false);
    }
  };

  const initial = petName.charAt(0).toUpperCase() || '?';

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={handlePress}
        disabled={uploading}
        accessibilityLabel={t('pets.choosePhoto')}
        style={styles.avatarContainer}
      >
        {/* Clipped inner circle - image / bg stays within bounds */}
        <View
          style={[
            styles.avatarInner,
            { borderRadius: theme.radii.pill, backgroundColor: theme.colors.primarySoft },
          ]}
        >
          {uri ? (
            <Image source={{ uri }} style={styles.avatarInner} />
          ) : (
            <AppText variant="h2" style={{ color: theme.colors.primary }}>
              {initial}
            </AppText>
          )}

          {uploading ? (
            <View
              style={[
                styles.overlay,
                { borderRadius: theme.radii.pill, backgroundColor: 'rgba(0,0,0,0.45)' },
              ]}
            >
              <ActivityIndicator color="#fff" />
            </View>
          ) : null}
        </View>

        {/* Camera badge - positioned at top-centre, half outside the circle */}
        {!uploading ? (
          <View
            style={[
              styles.editBadge,
              { backgroundColor: theme.colors.primary, borderRadius: theme.radii.pill },
            ]}
          >
            <Feather name="camera" size={12} color="#fff" />
          </View>
        ) : null}
      </Pressable>

      <AppText variant="bodySm" color="secondary" style={styles.hint}>
        {uri ? t('pets.tapToChangePhoto') : t('pets.tapToAddPhoto')}
      </AppText>

      {uploadError ? (
        <AppText variant="caption" style={{ color: theme.colors.danger, textAlign: 'center' }}>
          {uploadError}
        </AppText>
      ) : null}
    </View>
  );
};

const AVATAR_SIZE = 88;
const BADGE_SIZE  = 26;

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  avatarContainer: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    // no overflow: hidden - lets the badge render outside the circle
  },
  avatarInner: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: BADGE_SIZE,
    height: BADGE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    marginTop: 2,
  },
});
