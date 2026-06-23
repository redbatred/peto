import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import { hashPassword, verifyPassword } from '@/utils/password';
import { signAccessToken, signRefreshToken } from '@/utils/jwt';
import { emailPasswordChanged } from '@/utils/mailNotify';
import type { SupportedLocale } from '@/utils/locale';
import type { UpdateProfileInput } from './users.schemas';

/** Public user fields returned to the client (never includes passwordHash). */
const publicUserSelect = {
  id:        true,
  email:     true,
  fullName:  true,
  phone:     true,
  avatarUrl: true,
  locale:    true,
  emailVerified:  true,
  notifyMessages: true,
  notifyBookings: true,
  createdAt: true,
} as const;

export const usersService = {
  async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where:  { id: userId },
      select: publicUserSelect,
    });
    if (!user) throw new HttpError(404, 'User not found');
    return user;
  },

  /**
   * Permanently deletes the account and all associated data. Every relation
   * from User cascades (pets → appointments/records/vaccines/reminders/docs,
   * push tokens, reviews, conversations → messages, password resets), so a
   * single delete removes the full tree. Required by Apple 5.1.1(v) & Google Play.
   */
  async deleteAccount(userId: string) {
    await prisma.user.delete({ where: { id: userId } });
  },

  async updateProfile(userId: string, input: UpdateProfileInput) {
    // Changing the email invalidates a prior verification.
    let emailChanged = false;
    if (input.email) {
      const existing = await prisma.user.findUnique({ where: { email: input.email } });
      if (existing && existing.id !== userId) {
        throw new HttpError(409, 'Email already in use');
      }
      const current = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
      emailChanged = !!current && current.email.toLowerCase() !== input.email.toLowerCase();
    }

    return prisma.user.update({
      where: { id: userId },
      data: {
        ...(emailChanged && { emailVerified: false }),
        ...(input.fullName  !== undefined && { fullName:  input.fullName  }),
        ...(input.email     !== undefined && { email:     input.email     }),
        ...(input.phone     !== undefined && { phone:     input.phone     }),
        ...(input.avatarUrl !== undefined && { avatarUrl: input.avatarUrl }),
        ...(input.locale    !== undefined && { locale:    input.locale    }),
        ...(input.notifyMessages !== undefined && { notifyMessages: input.notifyMessages }),
        ...(input.notifyBookings !== undefined && { notifyBookings: input.notifyBookings }),
      },
      select: publicUserSelect,
    });
  },

  /** Change a password-account's password (verifies the current one first). */
  async changePassword(userId: string, currentPassword: string, newPassword: string, locale?: SupportedLocale) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true, email: true, locale: true },
    });
    if (!user) throw new HttpError(404, 'User not found');
    if (!user.passwordHash) {
      throw new HttpError(400, 'Your account has no password. Use "Forgot password" to set one.');
    }
    const ok = await verifyPassword(currentPassword, user.passwordHash);
    if (!ok) throw new HttpError(400, 'Current password is incorrect.');
    // Bump tokenVersion so every OTHER session is revoked, then re-issue this one
    // so the user stays signed in on the current device.
    const updated = await prisma.user.update({
      where: { id: userId },
      data:  { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
      select: { id: true, tokenVersion: true },
    });
    emailPasswordChanged(user.email, locale ?? user.locale);
    return {
      accessToken:  signAccessToken(updated.id, updated.tokenVersion),
      refreshToken: signRefreshToken(updated.id, updated.tokenVersion),
    };
  },
};
