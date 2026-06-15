import type { ChatMessage } from '@/types';

/**
 * Text to show as a conversation's last-message preview. Falls back to a media
 * label when the message is a photo/video with no caption.
 */
export function messagePreview(msg?: ChatMessage | null): string | undefined {
  if (!msg) return undefined;
  if (msg.body && msg.body.trim().length > 0) return msg.body;
  if (msg.mediaType === 'location') return 'Location';
  if (msg.mediaUrl) return msg.mediaType === 'video' ? 'Video' : 'Photo';
  return undefined;
}
