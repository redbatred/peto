import path from 'path';
import fs from 'fs';
import { execFile } from 'child_process';
import { Router } from 'express';
import multer, { FileFilterCallback } from 'multer';
import type { Request } from 'express';
import ffmpegPath from 'ffmpeg-static';
import { requireAuth } from '@/middleware/auth';

const UPLOADS_DIR = path.join(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

/**
 * Delete an uploaded file (and its video poster, if any) given its public
 * `/uploads/<name>` URL. Best-effort and traversal-safe: only files that resolve
 * inside the uploads dir are touched. Use when a record referencing a file is deleted.
 */
export function deleteUploadByUrl(url: string | null | undefined): void {
  if (!url) return;
  const name = url.split('/').pop();
  if (!name) return;
  const abs = path.join(UPLOADS_DIR, name);
  if (!abs.startsWith(UPLOADS_DIR + path.sep)) return; // never escape the uploads dir
  fs.promises.unlink(abs).catch(() => undefined);
  fs.promises.unlink(`${abs}.jpg`).catch(() => undefined); // generated video poster, if present
}

/**
 * Remux a video so its `moov` atom (index) sits at the FRONT of the file
 * (`+faststart`). Without this, phone-recorded MP4s put the index at the end,
 * forcing a streaming player to download the whole file before it can play a
 * single frame, the classic "video buffers forever then stalls" bug. This is a
 * stream copy (no re-encode), so it's fast and lossless. Best-effort.
 */
export function faststartVideoInPlace(absVideoPath: string): Promise<void> {
  return new Promise((resolve) => {
    if (!ffmpegPath) return resolve();
    const tmp = `${absVideoPath}.fs.mp4`;
    const child = execFile(
      ffmpegPath,
      ['-y', '-i', absVideoPath, '-c', 'copy', '-movflags', '+faststart', tmp],
      { timeout: 60_000 },
      (err) => {
        try {
          if (!err && fs.existsSync(tmp)) fs.renameSync(tmp, absVideoPath);
          else if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
        } catch { /* leave original in place */ }
        resolve();
      },
    );
    child.on('error', () => resolve());
  });
}

/**
 * Transcode a video to a chat-optimized MP4: capped at 1280px on the long edge,
 * H.264 + AAC, and `+faststart`. This is what WhatsApp/Telegram do, it shrinks a
 * 100MB+ phone clip to a few MB so it streams instantly. Re-encode (slower than a
 * remux) but bounded; resolves false on failure so the caller can fall back to a
 * plain faststart remux. `-loglevel error -nostats` keeps ffmpeg's stderr tiny so
 * it never overflows execFile's buffer on long clips.
 */
export function transcodeVideoInPlace(absVideoPath: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (!ffmpegPath) return resolve(false);
    const tmp = `${absVideoPath}.opt.mp4`;
    const child = execFile(
      ffmpegPath,
      [
        '-y', '-loglevel', 'error', '-nostats',
        '-i', absVideoPath,
        '-vf', "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '128k',
        '-movflags', '+faststart',
        '-max_muxing_queue_size', '1024',
        tmp,
      ],
      { timeout: 180_000, maxBuffer: 8 * 1024 * 1024 },
      (err) => {
        try {
          if (!err && fs.existsSync(tmp) && fs.statSync(tmp).size > 0) {
            fs.renameSync(tmp, absVideoPath);
            resolve(true);
          } else {
            if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
            resolve(false);
          }
        } catch { resolve(false); }
      },
    );
    child.on('error', () => resolve(false));
  });
}

/**
 * Extract a single cover frame from an uploaded video into `<file>.jpg` so the
 * app can show a lightweight poster image in lists instead of mounting a video
 * player per item. Best-effort: resolves quietly on any failure/timeout.
 */
export function makeVideoPoster(absVideoPath: string): Promise<string | null> {
  return new Promise((resolve) => {
    if (!ffmpegPath) return resolve(null);
    const posterPath = `${absVideoPath}.jpg`;
    const child = execFile(
      ffmpegPath,
      ['-y', '-ss', '0.5', '-i', absVideoPath, '-frames:v', '1', '-vf', 'scale=640:-2', posterPath],
      { timeout: 12_000 },
      (err) => resolve(err ? null : posterPath),
    );
    child.on('error', () => resolve(null));
  });
}

/**
 * Resize an image to fit within 1600px and recompress it (only keeping the
 * result if it's actually smaller). Camera photos are huge; chat apps ship them
 * at a sane resolution to save space and load instantly. Best-effort.
 */
export function optimizeImageInPlace(absPath: string): Promise<void> {
  return new Promise((resolve) => {
    if (!ffmpegPath) return resolve();
    const ext = path.extname(absPath).toLowerCase() || '.jpg';
    const tmp = `${absPath}.opt${ext}`;
    let origSize = 0;
    try { origSize = fs.statSync(absPath).size; } catch { /* ignore */ }
    const child = execFile(
      ffmpegPath,
      [
        '-y', '-loglevel', 'error', '-nostats',
        '-i', absPath,
        '-vf', "scale='min(1600,iw)':'min(1600,ih)':force_original_aspect_ratio=decrease",
        '-q:v', '4',
        tmp,
      ],
      { timeout: 30_000 },
      (err) => {
        try {
          const ok = !err && fs.existsSync(tmp) && fs.statSync(tmp).size > 0 && fs.statSync(tmp).size < origSize;
          if (ok) fs.renameSync(tmp, absPath);
          else if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
        } catch { /* keep original */ }
        resolve();
      },
    );
    child.on('error', () => resolve());
  });
}

/** Re-encode a voice note to mono AAC 48 kbps + faststart, much smaller, plenty for speech. */
export function optimizeAudioInPlace(absPath: string): Promise<void> {
  return new Promise((resolve) => {
    if (!ffmpegPath) return resolve();
    const tmp = `${absPath}.opt.m4a`;
    const child = execFile(
      ffmpegPath,
      ['-y', '-loglevel', 'error', '-nostats', '-i', absPath, '-c:a', 'aac', '-b:a', '48k', '-ac', '1', '-movflags', '+faststart', tmp],
      { timeout: 30_000 },
      (err) => {
        try {
          if (!err && fs.existsSync(tmp) && fs.statSync(tmp).size > 0) fs.renameSync(tmp, absPath);
          else if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
        } catch { /* keep original */ }
        resolve();
      },
    );
    child.on('error', () => resolve());
  });
}

/** Build the JSON for a chat/gallery media upload, optimizing the file in place. */
export async function mediaUploadResponse(filename: string, mimetype: string) {
  const isVideo = mimetype.startsWith('video/');
  const isAudio = mimetype.startsWith('audio/');
  const abs = path.join(UPLOADS_DIR, filename);
  if (isVideo) {
    // Compress + faststart so it streams instantly; if the transcode fails, at
    // least remux for faststart. Then snapshot a poster from the final file.
    const transcoded = await transcodeVideoInPlace(abs).catch(() => false);
    if (!transcoded) await faststartVideoInPlace(abs).catch(() => undefined);
    await makeVideoPoster(abs).catch(() => null);
  } else if (isAudio) {
    await optimizeAudioInPlace(abs).catch(() => undefined);
  } else {
    await optimizeImageInPlace(abs).catch(() => undefined);
  }
  return {
    url:       `/uploads/${filename}`,
    mediaType: isVideo ? 'video' : isAudio ? 'audio' : 'image',
    posterUrl: isVideo ? `/uploads/${filename}.jpg` : null,
  };
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});

// Exported so the business module can reuse the exact same image upload config
// (5 MB, JPEG/PNG/WebP) behind its own business-auth route.
export const imageUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (_req: Request, file, cb: FileFilterCallback) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed'));
    }
  },
});
const upload = imageUpload;

const documentUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req: Request, file, cb: FileFilterCallback) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, WebP images and PDF files are allowed'));
    }
  },
});

// Types/extensions a browser would render or execute inline if served from our
// origin (stored-XSS / drive-by risk). Everything else is allowed.
const BLOCKED_FILE_MIME = new Set([
  'text/html',
  'application/xhtml+xml',
  'image/svg+xml',
  'application/javascript',
  'text/javascript',
  'application/x-msdownload',
  'application/x-sh',
  'application/x-httpd-php',
]);
const BLOCKED_FILE_EXT = new Set([
  '.html', '.htm', '.xhtml', '.svg', '.js', '.mjs', '.exe', '.sh', '.bat', '.cmd', '.php', '.htaccess',
]);

// Chat document/file attachments: documents up to 32 MB (keep in sync with the
// app's MAX_DOCUMENT_BYTES in src/lib/uploadLimits.ts). Blocks file types a
// browser would render/execute inline. Exported so the business module can reuse
// it behind business auth.
export const fileUpload = multer({
  storage,
  limits: { fileSize: 32 * 1024 * 1024 },
  fileFilter: (_req: Request, file, cb: FileFilterCallback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (BLOCKED_FILE_MIME.has(file.mimetype) || BLOCKED_FILE_EXT.has(ext)) {
      cb(new Error('This file type is not allowed'));
    } else {
      cb(null, true);
    }
  },
});

/** JSON for a chat file/document upload (keeps the original name + size). */
export function fileUploadResponse(file: Express.Multer.File) {
  return {
    url:       `/uploads/${file.filename}`,
    mediaType: 'file' as const,
    fileName:  file.originalname,
    fileSize:  file.size,
  };
}

// Chat / gallery media: images and short videos. Exported so the business
// module can reuse the exact same config behind business auth.
export const mediaUpload = multer({
  storage,
  limits: { fileSize: 300 * 1024 * 1024 }, // 300 MB (chat/gallery videos)
  fileFilter: (_req: Request, file, cb: FileFilterCallback) => {
    if (
      file.mimetype.startsWith('image/') ||
      file.mimetype.startsWith('video/') ||
      file.mimetype.startsWith('audio/')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only image, video, and audio files are allowed'));
    }
  },
});

const router = Router();
router.use(requireAuth);

// Image or video attachment (chat, gallery). Returns the URL + resolved type
// and, for videos, a generated poster URL.
router.post('/chat-media', mediaUpload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }
    res.json(await mediaUploadResponse(req.file.filename, req.file.mimetype));
  } catch (err) { next(err); }
});

// Document / file attachment (chat). Any type, keeps original name + size.
router.post('/chat-file', fileUpload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }
  res.json(fileUploadResponse(req.file));
});

router.post('/pet-photo', upload.single('photo'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }
  res.json({ url: `/uploads/${req.file.filename}` });
});

router.post('/avatar', upload.single('photo'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }
  res.json({ url: `/uploads/${req.file.filename}` });
});

router.post('/document', documentUpload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }
  res.json({
    url:      `/uploads/${req.file.filename}`,
    mimeType: req.file.mimetype,
    size:     req.file.size,
  });
});

export default router;
