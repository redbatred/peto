import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env';
import { prisma } from '@/prisma/client';
import { HttpError } from './error';

export interface AuthedRequest extends Request {
  userId?: string;
}

export async function requireAuth(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(new HttpError(401, 'Unauthorized'));
  }
  try {
    const token = header.slice('Bearer '.length);
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as { sub: string; tv?: number };
    // Kill-switch: reject tokens whose version is stale (session revoked) or
    // whose account no longer exists. One indexed lookup per request.
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { tokenVersion: true },
    });
    if (!user || user.tokenVersion !== (payload.tv ?? 0)) {
      return next(new HttpError(401, 'Session expired'));
    }
    req.userId = payload.sub;
    return next();
  } catch {
    return next(new HttpError(401, 'Invalid or expired token'));
  }
}
