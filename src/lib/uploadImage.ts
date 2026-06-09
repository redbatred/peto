import { Platform } from 'react-native';
import { SERVER_BASE_URL } from './config';
import { useAuthStore } from '@/store/authStore';

export type UploadEndpoint = 'pet-photo' | 'avatar';

/**
 * Uploads a local image URI to the server and returns the full public URL.
 * Uses native fetch (not the api helper) so the runtime sets the multipart
 * boundary itself. On web, the picker URI is a blob/data URL that must be
 * fetched into a real Blob before it can be appended to FormData.
 */
export async function uploadImage(localUri: string, endpoint: UploadEndpoint): Promise<string> {
  const token = useAuthStore.getState().accessToken;

  const filename = (localUri.split('/').pop() || 'photo.jpg').split('?')[0];
  const ext = filename.split('.').pop()?.toLowerCase() ?? 'jpg';
  const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

  const formData = new FormData();
  if (Platform.OS === 'web') {
    const blob = await (await fetch(localUri)).blob();
    formData.append('photo', blob, filename);
  } else {
    formData.append('photo', { uri: localUri, name: filename, type: mime } as unknown as Blob);
  }

  const response = await fetch(`${SERVER_BASE_URL}/api/uploads/${endpoint}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token ?? ''}` },
    body: formData,
  });

  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    throw new Error((json as Record<string, string>).error ?? 'Upload failed');
  }

  const { url } = (await response.json()) as { url: string };
  return `${SERVER_BASE_URL}${url}`;
}
