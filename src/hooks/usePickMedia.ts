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
/**
 * Source hint so the composer can map WhatsApp-style tiles to a specific action:
 * `photo` snaps a still immediately (the inline camera), `camera` asks
 * photo-or-video, `library` opens the gallery directly, and omitted shows the
 * full chooser.
 */
export type PickMediaSource = 'photo' | 'camera' | 'library';

export function usePickMedia() {
  const dialog = useDialog();

  return async function pickMedia(source?: PickMediaSource): Promise<PickedMedia | null> {
    let mode: 'photo' | 'video' | 'library' | null = null;
    if (source === 'photo') {
      mode = 'photo';
    } else if (source === 'library') {
      mode = 'library';
    } else if (source === 'camera') {
      const cam = await dialog.choose({
        title: 'Camera',
        options: [
          { label: 'Take Photo', value: 'photo' },
          { label: 'Record Video', value: 'video' },
        ],
      });
      mode = cam === 'photo' || cam === 'video' ? cam : null;
    } else {
      const chosen = await dialog.choose({
        title: 'Add a photo or video',
        options: [
          { label: 'Take Photo', value: 'photo' },
          { label: 'Record Video', value: 'video' },
          { label: 'Choose from Library', value: 'library' },
        ],
      });
      mode = chosen === 'photo' || chosen === 'video' || chosen === 'library' ? chosen : null;
    }
    if (!mode) return null;

    const toMedia = (asset: ImagePicker.ImagePickerAsset): PickedMedia => ({
      uri: asset.uri,
      mediaType: asset.type === 'video' ? 'video' : 'image',
    });

    if (mode === 'photo' || mode === 'video') {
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
        mode === 'video'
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
