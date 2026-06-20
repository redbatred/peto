import * as DocumentPicker from 'expo-document-picker';
import type { PickedFile } from '@/features/chat/createChatHooks';

/**
 * Reusable document picker for chat attachments. Returns the local uri, original
 * name, mime type and size, or null if cancelled.
 */
export function usePickDocument() {
  return async function pickDocument(type?: string | string[]): Promise<PickedFile | null> {
    const res = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: false,
      type,
    });
    if (res.canceled || !res.assets?.[0]) return null;
    const a = res.assets[0];
    return {
      uri: a.uri,
      name: a.name ?? 'document',
      mime: a.mimeType ?? 'application/octet-stream',
      size: a.size ?? 0,
    };
  };
}
