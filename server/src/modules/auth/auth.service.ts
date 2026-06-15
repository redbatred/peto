import { randomInt } from 'node:crypto';
import { prisma } from '@/prisma/client';
import { env } from '@/config/env';
import { HttpError } from '@/middleware/error';
import { hashPassword, verifyPassword } from '@/utils/password';
import { sendPasswordResetEmail } from '@/utils/mailer';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '@/utils/jwt';
import { verifyGoogleIdToken } from '@/utils/google';
import { notifyAdmins } from '@/modules/admin/admin.push';
import { audit } from '@/utils/audit';
import { LoginInput, RegisterInput } from './auth.schemas';

/** Public user fields returned to the client (never includes passwordHash). */
const publicUserSelect = {
  id:        true,
  email:     true,
  fullName:  true,
  phone:     true,
  avatarUrl: true,
  locale:    true,
  notifyMessages: true,
  notifyBookings: true,
  createdAt: true,
} as const;

function issueSession(user: { id: string; tokenVersion?: number }) {
  const tv = user.tokenVersion ?? 0;
  return {
    accessToken:  signAccessToken(user.id, tv),
    refreshToken: signRefreshToken(user.id, tv),
  };
}

export const authService = {
  async register(input: RegisterInput) {
    const existing = await prisma.user.findUnique({
      where: { email: input.email },
    });
    if (existing) throw new HttpError(409, 'Email already registered');

    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        fullName: input.fullName,
      },
      select: publicUserSelect,
    });

    void notifyAdmins({
      title: 'New user signup',
      body: `${user.fullName} (${user.email}) just joined.`,
      type: 'user',
      url: `/users/${user.id}`,
      tag: 'user-signup',
    });

    return { user, ...issueSession(user) };
  },

  async login(input: LoginInput) {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
    });
    if (!user) throw new HttpError(401, 'Invalid credentials');

    // SSO-only accounts have no password - guide them to the right method.
    if (!user.passwordHash) {
      throw new HttpError(401, 'This account uses Google sign-in. Tap "Continue with Google".');
    }

    const ok = await verifyPassword(input.password, user.passwordHash);
    if (!ok) throw new HttpError(401, 'Invalid credentials');

    return {
      user: {
        id:        user.id,
        email:     user.email,
        fullName:  user.fullName,
        phone:     user.phone,
        avatarUrl: user.avatarUrl,
        locale:    user.locale,
        createdAt: user.createdAt,
      },
      ...issueSession(user),
    };
  },

  /**
   * Sign in (or sign up) with a Google ID token. The token is cryptographically
   * verified server-side, then we link by googleId, fall back to linking an
   * existing account by email, or create a new SSO account.
   */
  async loginWithGoogle(idToken: string) {
    const profile = await verifyGoogleIdToken(idToken);
    if (!profile.emailVerified) {
      throw new HttpError(401, 'Your Google email is not verified.');
    }

    // 1) Already linked to this Google account.
    let user = await prisma.user.findUnique({ where: { googleId: profile.googleId } });

    // 2) Existing email/password account - link Google to it.
    if (!user) {
      const byEmail = await prisma.user.findUnique({ where: { email: profile.email } });
      if (byEmail) {
        user = await prisma.user.update({
          where: { id: byEmail.id },
          data:  {
            googleId:  profile.googleId,
            avatarUrl: byEmail.avatarUrl ?? profile.picture ?? null,
          },
        });
      }
    }

    // 3) Brand-new account.
    if (!user) {
      user = await prisma.user.create({
        data: {
          email:     profile.email,
          fullName:  profile.name,
          googleId:  profile.googleId,
          avatarUrl: profile.picture ?? null,
        },
      });
      void notifyAdmins({
        title: 'New user signup (Google)',
        body: `${user.fullName} (${user.email}) just joined.`,
        type: 'user',
        url: `/users/${user.id}`,
        tag: 'user-signup',
      });
    }

    return {
      user: {
        id:        user.id,
        email:     user.email,
        fullName:  user.fullName,
        phone:     user.phone,
        avatarUrl: user.avatarUrl,
        locale:    user.locale,
        createdAt: user.createdAt,
      },
      ...issueSession(user),
    };
  },

  async refresh(refreshToken: string) {
    let payload: { sub: string; tv: number };
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw new HttpError(401, 'Invalid refresh token');
    }
    // Reject tokens from a revoked session (tokenVersion bumped / account gone).
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, tokenVersion: true },
    });
    if (!user || user.tokenVersion !== payload.tv) {
      throw new HttpError(401, 'Session expired');
    }
    return issueSession(user);
  },

  /**
   * Starts a password reset: issues a short-lived 6-digit code (stored hashed).
   * Always resolves the same way regardless of whether the email exists, so it
   * never reveals which addresses are registered. In a real deployment the code
   * would be emailed; here it's logged server-side (and returned in dev only).
   */
  async requestPasswordReset(email: string): Promise<{ devCode?: string }> {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });

    // Only password accounts can reset; SSO-only accounts have no password.
    if (user?.passwordHash) {
      const code = String(randomInt(100000, 1000000)); // CSPRNG 6-digit code
      const codeHash = await hashPassword(code);

      // Invalidate any prior outstanding codes, then store the new one.
      await prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } });
      await prisma.passwordReset.create({
        data: { userId: user.id, codeHash, expiresAt: new Date(Date.now() + 15 * 60_000) },
      });

      // Email the code. The mailer logs the body in dev and warns (never logging
      // the code) in prod when SMTP is unconfigured.
      await sendPasswordResetEmail(user.email, code);
      // Surface the code outside production so it's usable without an email provider.
      if (env.NODE_ENV !== 'production') return { devCode: code };
    }

    return {};
  },

  /** Completes a reset: verifies the code, then sets the new password. */
  async resetPassword(email: string, code: string, newPassword: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) throw new HttpError(400, 'Invalid or expired code.');

    const reset = await prisma.passwordReset.findFirst({
      where:   { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!reset) throw new HttpError(400, 'Invalid or expired code.');

    const ok = await verifyPassword(code, reset.codeHash);
    if (!ok) throw new HttpError(400, 'Invalid or expired code.');

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        // Bump tokenVersion: a password reset logs out every existing session.
        data:  { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
      }),
      prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
      // Drop any other outstanding codes for this user.
      prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } }),
    ]);

    void audit({
      actorType: 'user', actorId: user.id, actorLabel: user.email,
      action: 'password.reset', targetType: 'user', targetId: user.id,
    });
  },
};
