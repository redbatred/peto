import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env';
import { HttpError } from '@/middleware/error';

export interface AdminRequest extends Request {
  adminId?: string;
}

/**
 * Guards admin routes. Tokens are signed with ADMIN_JWT_SECRET - a secret
 * distinct from the app's - so neither a user nor a business token can ever
 * authorize here. When the secret is unset the whole surface is disabled.
 */
export function requireAdmin(req: AdminRequest, _res: Response, next: NextFunction) {
  if (!env.ADMIN_JWT_SECRET) return next(new HttpError(503, 'Admin panel is not configured'));

  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next(new HttpError(401, 'Unauthorized'));
  try {
    const payload = jwt.verify(header.slice('Bearer '.length), env.ADMIN_JWT_SECRET) as {
      sub: string;
      adm?: boolean;
    };
    if (!payload.adm) return next(new HttpError(401, 'Unauthorized'));
    req.adminId = payload.sub;
    return next();
  } catch {
    return next(new HttpError(401, 'Invalid or expired session'));
  }
}
