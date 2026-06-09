import { OAuth2Client } from 'google-auth-library';
import { env } from '@/config/env';
import { HttpError } from '@/middleware/error';

/** All configured Google client IDs - accepted as valid token audiences. */
export const googleClientIds = [
  env.GOOGLE_WEB_CLIENT_ID,
  env.GOOGLE_IOS_CLIENT_ID,
  env.GOOGLE_ANDROID_CLIENT_ID,
].filter((id): id is string => !!id);

export const isGoogleConfigured = googleClientIds.length > 0;

const client = new OAuth2Client();

export interface GoogleProfile {
  googleId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
}

/**
 * Verifies a Google ID token's signature, expiry, issuer, and audience against
 * our configured client IDs, then returns the trusted profile claims. Never
 * trust the client's word for identity - only what Google signed.
 */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile> {
  if (!isGoogleConfigured) {
    throw new HttpError(501, 'Google sign-in is not configured on the server.');
  }

  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken, audience: googleClientIds });
    payload = ticket.getPayload();
  } catch {
    throw new HttpError(401, 'Invalid Google token.');
  }

  if (!payload?.sub || !payload.email) {
    throw new HttpError(401, 'Google token is missing required fields.');
  }
  // Google sets `iss` to one of these; verifyIdToken already checks it, but be explicit.
  if (payload.iss !== 'accounts.google.com' && payload.iss !== 'https://accounts.google.com') {
    throw new HttpError(401, 'Invalid Google token issuer.');
  }

  return {
    googleId:      payload.sub,
    email:         payload.email.toLowerCase(),
    emailVerified: payload.email_verified === true,
    name:          payload.name ?? payload.email.split('@')[0],
    picture:       payload.picture,
  };
}
