import * as ImagePicker from 'expo-image-picker';
import { useDialog } from '@/components/feedback/DialogProvider';

export interface PickedMedia {
  uri: string;
  mediaType: 'image' | 'video';
}

/**
 * Reusable picker for a photo OR video. Offers a dedicated "Record Video"
 * option because, on Android, the camera launched with mixed photo+video types
 * only captures stills; recording requires a video-only camera launch. Handles
 * permissions and returns the local URI + type (or null if cancelled / denied).
 */
export function usePickMedia() {
  const dialog = useDialog();

  return async function pickMedia(): Promise<PickedMedia | null> {
    const source = await dialog.choose({
      title: 'Add a photo or video',
      options: [
        { label: 'Take Photo', value: 'photo' },
        { label: 'Record Video', value: 'video' },
        { label: 'Choose from Library', value: 'library' },
      ],
    });
    if (!source) return null;

    const toMedia = (asset: ImagePicker.ImagePickerAsset): PickedMedia => ({
      uri: asset.uri,
      mediaType: asset.type === 'video' ? 'video' : 'image',
    });

    if (source === 'photo' || source === 'video') {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        await dialog.alert({
          title: 'Camera access needed',
          message: 'Allow camera access in Settings to take a photo or video.',
          tone: 'danger',
        });
        return null;
      }
      const result = await ImagePicker.launchCameraAsync(
        source === 'video'
          ? { mediaTypes: ['videos'], videoMaxDuration: 60, quality: 0.8 }
          : { mediaTypes: ['images'], quality: 0.8 },
      );
      if (result.canceled || !result.assets[0]) return null;
      return toMedia(result.assets[0]);
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      await dialog.alert({
        title: 'Photo access needed',
        message: 'Allow photo access in Settings to choose a photo or video.',
        tone: 'danger',
      });
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return null;
    return toMedia(result.assets[0]);
  };
}
