/**
 * Shared client-side upload limits. Keep MAX_DOCUMENT_BYTES in sync with the
 * server's `fileUpload` multer limit (server/src/modules/uploads/uploads.routes.ts).
 */
export const MAX_DOCUMENT_BYTES = 32 * 1024 * 1024; // 32 MB

/** Human-readable byte size, e.g. "2.3 MB", "512 KB". */
export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
