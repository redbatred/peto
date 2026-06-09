import { Platform } from 'react-native';
import { SERVER_BASE_URL } from './config';
import { useAuthStore } from '@/store/authStore';
import { useBusinessAuthStore } from '@/store/businessAuthStore';

type MediaType = 'image' | 'video' | 'audio';

/** Called with upload progress as a fraction 0..1. */
export type UploadProgress = (fraction: number) => void;

function mimeFor(localUri: string, mediaType: MediaType): string {
  const ext = (localUri.split('.').pop() || '').split('?')[0].toLowerCase();
  if (mediaType === 'audio') {
    if (ext === 'm4a') return 'audio/m4a';
    if (ext === 'caf') return 'audio/x-caf';
    if (ext === 'mp3') return 'audio/mpeg';
    if (ext === 'wav') return 'audio/wav';
    return 'audio/mp4';
  }
  if (mediaType === 'video') {
    if (ext === 'mov') return 'video/quicktime';
    if (ext === 'm4v') return 'video/x-m4v';
    return 'video/mp4';
  }
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
}

/**
 * POST a multipart upload via XMLHttpRequest so we get real upload-progress
 * events (RN's fetch has no upload progress). Resolves to the absolute media
 * URL on success, rejects with a readable Error otherwise.
 */
async function upload(
  localUri: string,
  mediaType: MediaType,
  path: string,
  token: string | null,
  onProgress?: UploadProgress,
): Promise<string> {
  const fallbackExt = mediaType === 'video' ? 'mp4' : mediaType === 'audio' ? 'm4a' : 'jpg';
  const filename = (localUri.split('/').pop() || `media.${fallbackExt}`).split('?')[0];
  const mime = mimeFor(localUri, mediaType);

  const formData = new FormData();
  if (Platform.OS === 'web') {
    const blob = await (await fetch(localUri)).blob();
    formData.append('file', blob, filename);
  } else {
    formData.append('file', { uri: localUri, name: filename, type: mime } as unknown as Blob);
  }

  const json = await xhrUpload(path, token, formData, onProgress);
  return `${SERVER_BASE_URL}${json.url}`;
}

/** Shared multipart POST with real upload-progress; resolves the parsed JSON. */
function xhrUpload(
  path: string,
  token: string | null,
  formData: FormData,
  onProgress?: UploadProgress,
): Promise<Record<string, string>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SERVER_BASE_URL}${path}`);
    xhr.setRequestHeader('Authorization', `Bearer ${token ?? ''}`);

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && e.total > 0) onProgress(Math.min(1, e.loaded / e.total));
      };
    }

    xhr.onload = () => {
      let json: Record<string, string> = {};
      try { json = JSON.parse(xhr.responseText); } catch { /* non-JSON body */ }
      if (xhr.status >= 200 && xhr.status < 300 && json.url) {
        onProgress?.(1);
        resolve(json);
      } else {
        reject(new Error(json.error ?? 'Upload failed. Please try again.'));
      }
    };
    xhr.onerror = () => reject(new Error('Network error. Please check your connection and try again.'));
    xhr.ontimeout = () => reject(new Error('Upload timed out. Please try again.'));
    xhr.send(formData);
  });
}

/** Upload chat media as a pet owner (consumer token). */
export function uploadChatMedia(localUri: string, mediaType: MediaType, onProgress?: UploadProgress): Promise<string> {
  return upload(localUri, mediaType, '/api/uploads/chat-media', useAuthStore.getState().accessToken, onProgress);
}

/** Upload chat media as a business (business token). */
export function uploadBusinessChatMedia(localUri: string, mediaType: MediaType, onProgress?: UploadProgress): Promise<string> {
  return upload(localUri, mediaType, '/api/business/uploads/chat-media', useBusinessAuthStore.getState().accessToken, onProgress);
}

export interface UploadedFile {
  url: string;
  fileName: string;
  fileSize: number;
}

async function uploadFile(
  localUri: string,
  name: string,
  mime: string,
  path: string,
  token: string | null,
  onProgress?: UploadProgress,
): Promise<UploadedFile> {
  const formData = new FormData();
  if (Platform.OS === 'web') {
    const blob = await (await fetch(localUri)).blob();
    formData.append('file', blob, name);
  } else {
    formData.append('file', { uri: localUri, name, type: mime || 'application/octet-stream' } as unknown as Blob);
  }
  const json = await xhrUpload(path, token, formData, onProgress);
  return {
    url: `${SERVER_BASE_URL}${json.url}`,
    fileName: json.fileName ?? name,
    fileSize: Number(json.fileSize ?? 0),
  };
}

/** Upload a chat document/file as a pet owner. */
export function uploadChatFile(localUri: string, name: string, mime: string, onProgress?: UploadProgress): Promise<UploadedFile> {
  return uploadFile(localUri, name, mime, '/api/uploads/chat-file', useAuthStore.getState().accessToken, onProgress);
}

/** Upload a chat document/file as a business. */
export function uploadBusinessChatFile(localUri: string, name: string, mime: string, onProgress?: UploadProgress): Promise<UploadedFile> {
  return uploadFile(localUri, name, mime, '/api/business/uploads/chat-file', useBusinessAuthStore.getState().accessToken, onProgress);
}
