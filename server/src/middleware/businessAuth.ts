import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env';
import { HttpError } from './error';

export interface BusinessAuthedRequest extends Request {
  businessUserId?: string;
  clinicId?: string;
}

export function requireBusinessAuth(
  req: BusinessAuthedRequest,
  _res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next(new HttpError(401, 'Unauthorized'));
  try {
    const token = header.slice(7);
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
      sub: string;
      role?: string;
      clinicId?: string;
    };
    if (payload.role !== 'business') return next(new HttpError(403, 'Forbidden'));
    req.businessUserId = payload.sub;
    req.clinicId = payload.clinicId;
    return next();
  } catch {
    return next(new HttpError(401, 'Invalid or expired token'));
  }
}
