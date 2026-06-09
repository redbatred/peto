import { Platform } from 'react-native';
import { SERVER_BASE_URL } from './config';
import { useBusinessAuthStore } from '@/store/businessAuthStore';

/**
 * Uploads a clinic profile photo using the business auth token and returns its
 * full public URL. Business counterpart of `uploadImage` (which uses the
 * consumer token); hits the business-authed upload route.
 */
export async function uploadClinicPhoto(localUri: string): Promise<string> {
  const token = useBusinessAuthStore.getState().accessToken;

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

  const response = await fetch(`${SERVER_BASE_URL}/api/business/uploads/clinic-photo`, {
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
