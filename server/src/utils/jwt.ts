import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '@/config/env';

export function signAccessToken(userId: string) {
  return jwt.sign({ sub: userId }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL,
  } as SignOptions);
}

export function signRefreshToken(userId: string) {
  return jwt.sign({ sub: userId, type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_TTL,
  } as SignOptions);
}

export function verifyRefreshToken(token: string): { sub: string } {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as { sub: string };
}

export function signBusinessAccessToken(businessUserId: string, clinicId: string) {
  return jwt.sign(
    { sub: businessUserId, role: 'business', clinicId },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_TTL } as SignOptions,
  );
}

export function signBusinessRefreshToken(businessUserId: string, clinicId: string) {
  return jwt.sign(
    { sub: businessUserId, role: 'business', type: 'refresh', clinicId },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_TTL } as SignOptions,
  );
}

export function verifyBusinessRefreshToken(token: string): { sub: string; clinicId: string } {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as {
    sub: string;
    role: string;
    type: string;
    clinicId: string;
  };
  if (payload.role !== 'business' || payload.type !== 'refresh') {
    throw new Error('invalid token');
  }
  return { sub: payload.sub, clinicId: payload.clinicId };
}
