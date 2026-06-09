import * as ImagePicker from 'expo-image-picker';
import { useDialog } from '@/components/feedback/DialogProvider';

interface PickImageOptions {
  /** Crop aspect ratio for the built-in editor. Defaults to a square. */
  aspect?: [number, number];
}

/**
 * Reusable image picker that lets the user choose between the camera and the
 * photo library (via the in-app dialog sheet), handles the matching permission
 * request, and returns the picked local image URI (or null if cancelled or
 * permission denied). Callers upload the returned URI however they need.
 *
 * Must be used within DialogProvider (mounted app-wide).
 */
export function usePickImage() {
  const dialog = useDialog();

  return async function pickImage(opts?: PickImageOptions): Promise<string | null> {
    const aspect = opts?.aspect ?? [1, 1];

    const source = await dialog.choose({
      title: 'Add photo',
      options: [
        { label: 'Take Photo', value: 'camera' },
        { label: 'Choose from Library', value: 'library' },
      ],
    });
    if (!source) return null;

    if (source === 'camera') {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        await dialog.alert({
          title: 'Camera access needed',
          message: 'Allow camera access in Settings to take a photo.',
          tone: 'danger',
        });
        return null;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect,
        quality: 0.8,
      });
      if (result.canceled || !result.assets[0]) return null;
      return result.assets[0].uri;
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      await dialog.alert({
        title: 'Photo access needed',
        message: 'Allow photo access in Settings to choose a photo.',
        tone: 'danger',
      });
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect,
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return null;
    return result.assets[0].uri;
  };
}
