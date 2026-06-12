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

/**
 * Like {@link requireAuth} but never rejects: if a valid bearer token is present
 * it sets `req.userId`, otherwise it just continues anonymously. For public
 * endpoints that reveal extra fields to the authenticated owner (e.g. a clinic's
 * exact location/contacts unlock for a customer with a booking).
 */
export async function optionalAuth(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next();
  try {
    const token = header.slice('Bearer '.length);
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as { sub: string; tv?: number };
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { tokenVersion: true },
    });
    if (user && user.tokenVersion === (payload.tv ?? 0)) req.userId = payload.sub;
  } catch {
    // Ignore bad/expired tokens: this endpoint is usable anonymously.
  }
  return next();
}
