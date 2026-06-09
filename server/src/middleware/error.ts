import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ error: 'Not Found' });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'ValidationError',
      issues: err.flatten(),
    });
  }
  if (err instanceof HttpError) {
    return res
      .status(err.status)
      .json({ error: err.message, details: err.details });
  }
  // Multer upload errors (size limit, etc.) get a clean client-facing message.
  if (err && typeof err === 'object' && (err as { name?: string }).name === 'MulterError') {
    const code = (err as { code?: string }).code;
    if (code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'That file is too large. Please choose a shorter or smaller video.' });
    }
    return res.status(400).json({ error: (err as { message?: string }).message ?? 'Upload failed' });
  }
  // eslint-disable-next-line no-console
  console.error('[Unhandled error]', err);
  return res.status(500).json({ error: 'Internal Server Error' });
}
