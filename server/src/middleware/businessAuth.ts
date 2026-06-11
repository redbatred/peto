import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env';
import { prisma } from '@/prisma/client';
import { HttpError } from './error';

export interface BusinessAuthedRequest extends Request {
  businessUserId?: string;
  clinicId?: string;
}

export async function requireBusinessAuth(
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
      tv?: number;
    };
    if (payload.role !== 'business') return next(new HttpError(403, 'Forbidden'));
    // Kill-switch: reject revoked sessions / deleted business accounts.
    const biz = await prisma.businessUser.findUnique({
      where: { id: payload.sub },
      select: { tokenVersion: true },
    });
    if (!biz || biz.tokenVersion !== (payload.tv ?? 0)) {
      return next(new HttpError(401, 'Session expired'));
    }
    req.businessUserId = payload.sub;
    req.clinicId = payload.clinicId;
    return next();
  } catch {
    return next(new HttpError(401, 'Invalid or expired token'));
  }
}
