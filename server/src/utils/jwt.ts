import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '@/config/env';

// `tv` (token version) is embedded in every token and checked against the
// account's current tokenVersion. Incrementing the account's version instantly
// invalidates all previously issued tokens (logout-everywhere / kill-switch).

export function signAccessToken(userId: string, tokenVersion = 0) {
  return jwt.sign({ sub: userId, tv: tokenVersion }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL,
  } as SignOptions);
}

export function signRefreshToken(userId: string, tokenVersion = 0) {
  return jwt.sign({ sub: userId, tv: tokenVersion, type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_TTL,
  } as SignOptions);
}

export function verifyRefreshToken(token: string): { sub: string; tv: number } {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as { sub: string; tv?: number };
  return { sub: payload.sub, tv: payload.tv ?? 0 };
}

export function signBusinessAccessToken(businessUserId: string, clinicId: string, tokenVersion = 0) {
  return jwt.sign(
    { sub: businessUserId, role: 'business', clinicId, tv: tokenVersion },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_TTL } as SignOptions,
  );
}

export function signBusinessRefreshToken(businessUserId: string, clinicId: string, tokenVersion = 0) {
  return jwt.sign(
    { sub: businessUserId, role: 'business', type: 'refresh', clinicId, tv: tokenVersion },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_TTL } as SignOptions,
  );
}

export function verifyBusinessRefreshToken(token: string): { sub: string; clinicId: string; tv: number } {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as {
    sub: string;
    role: string;
    type: string;
    clinicId: string;
    tv?: number;
  };
  if (payload.role !== 'business' || payload.type !== 'refresh') {
    throw new Error('invalid token');
  }
  return { sub: payload.sub, clinicId: payload.clinicId, tv: payload.tv ?? 0 };
}
