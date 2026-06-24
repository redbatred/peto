import { randomInt } from 'node:crypto';
import { prisma } from '@/prisma/client';
import { env } from '@/config/env';
import { HttpError } from '@/middleware/error';
import { hashPassword, verifyPassword } from '@/utils/password';
import { sendPasswordResetEmail, sendVerificationEmail } from '@/utils/mailer';
import { emailWelcome, emailPasswordChanged } from '@/utils/mailNotify';
import type { SupportedLocale } from '@/utils/locale';
import {
  signBusinessAccessToken,
  signBusinessRefreshToken,
  verifyBusinessRefreshToken,
} from '@/utils/jwt';
import type { BusinessRegisterInput, BusinessLoginInput } from './business.schemas';
import { notifyAdmins } from '@/modules/admin/admin.push';
import { audit } from '@/utils/audit';

export const businessService = {
  async register(input: BusinessRegisterInput, locale: SupportedLocale = 'en') {
    const existing = await prisma.businessUser.findUnique({
      where: { email: input.email },
    });
    if (existing) throw new HttpError(409, 'Email already registered');

    const passwordHash = await hashPassword(input.password);

    const result = await prisma.$transaction(async (tx) => {
      // Default to a service business unless the signup says otherwise.
      const sellsProducts = input.sellsProducts ?? false;
      const takesBookings = input.takesBookings ?? true;
      const clinic = await tx.clinic.create({
        data: {
          name:        input.clinicName,
          kind:        input.kind,
          takesBookings,
          sellsProducts,
          productTypes: sellsProducts ? (input.productTypes ?? []) : undefined,
          addressLine: input.addressLine,
          city:        input.city,
          phone:       input.phone,
          rating:      0,
          reviewCount: 0,
        },
      });
      const businessUser = await tx.businessUser.create({
        data: {
          email:        input.email,
          passwordHash,
          fullName:     input.fullName,
          phone:        input.phone,
          clinicId:     clinic.id,
          // Remember the app language for transactional emails.
          locale,
        },
        select: { id: true, email: true, fullName: true, clinicId: true, emailVerified: true, notifyMessages: true, notifyBookings: true, createdAt: true },
      });
      return { businessUser, clinic };
    });

    // Kick off email verification (soft / non-blocking; skipped under test).
    if (env.NODE_ENV !== 'test') void this.requestEmailVerification(result.businessUser.id);

    void notifyAdmins({
      title: 'New business registered',
      body: `${result.clinic.name} (${result.businessUser.email}) joined as a ${result.clinic.kind} business.`,
      type: 'business',
      url: `/businesses/${result.businessUser.id}`,
      tag: 'business-signup',
    });

    return {
      businessUser: result.businessUser,
      clinic:       result.clinic,
      accessToken:  signBusinessAccessToken(result.businessUser.id, result.businessUser.clinicId),
      refreshToken: signBusinessRefreshToken(result.businessUser.id, result.businessUser.clinicId),
    };
  },

  async login(input: BusinessLoginInput) {
    const user = await prisma.businessUser.findUnique({
      where:   { email: input.email },
      include: { clinic: { include: { services: { orderBy: { name: 'asc' } } } } },
    });
    if (!user) throw new HttpError(401, 'Invalid credentials');
    const ok = await verifyPassword(input.password, user.passwordHash);
    if (!ok) throw new HttpError(401, 'Invalid credentials');
    return {
      businessUser: { id: user.id, email: user.email, fullName: user.fullName, clinicId: user.clinicId, emailVerified: user.emailVerified, notifyMessages: user.notifyMessages, notifyBookings: user.notifyBookings },
      clinic:       user.clinic,
      accessToken:  signBusinessAccessToken(user.id, user.clinicId, user.tokenVersion),
      refreshToken: signBusinessRefreshToken(user.id, user.clinicId, user.tokenVersion),
    };
  },

  /**
   * Permanently deletes the clinic and all its data. The Appointment→Clinic FK
   * is RESTRICT, so its appointments are removed first; deleting the clinic then
   * cascades services, reviews, conversations and the business user.
   */
  async deleteAccount(clinicId: string) {
    await prisma.$transaction([
      prisma.appointment.deleteMany({ where: { clinicId } }),
      prisma.clinic.delete({ where: { id: clinicId } }),
    ]);
  },

  /**
   * Starts a business password reset: issues a short-lived 6-digit code (stored
   * hashed). Always resolves the same way regardless of whether the email exists,
   * so it never reveals which addresses are registered. In a real deployment the
   * code would be emailed; here it's logged server-side (returned in dev only).
   */
  async requestPasswordReset(email: string, localeOverride?: SupportedLocale): Promise<{ devCode?: string }> {
    const user = await prisma.businessUser.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (user) {
      const code = String(randomInt(100000, 1000000)); // CSPRNG 6-digit code
      const codeHash = await hashPassword(code);

      await prisma.businessPasswordReset.deleteMany({
        where: { businessUserId: user.id, usedAt: null },
      });
      await prisma.businessPasswordReset.create({
        data: {
          businessUserId: user.id,
          codeHash,
          expiresAt: new Date(Date.now() + 15 * 60_000),
        },
      });

      await sendPasswordResetEmail(user.email, code, {
        locale: localeOverride ?? (user.locale as SupportedLocale),
        appPath: 'business-forgot-password',
      });
      if (env.NODE_ENV !== 'production') return { devCode: code };
    }

    return {};
  },

  /** Completes a business reset: verifies the code, then sets the new password. */
  async resetPassword(email: string, code: string, newPassword: string): Promise<void> {
    const user = await prisma.businessUser.findUnique({
      where: { email: email.toLowerCase() },
    });
    if (!user) throw new HttpError(400, 'Invalid or expired code.');

    const reset = await prisma.businessPasswordReset.findFirst({
      where:   { businessUserId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!reset) throw new HttpError(400, 'Invalid or expired code.');

    const ok = await verifyPassword(code, reset.codeHash);
    if (!ok) throw new HttpError(400, 'Invalid or expired code.');

    await prisma.$transaction([
      prisma.businessUser.update({
        where: { id: user.id },
        // Bump tokenVersion: a password reset logs out every existing session.
        data:  { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
      }),
      prisma.businessPasswordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
      prisma.businessPasswordReset.deleteMany({ where: { businessUserId: user.id, usedAt: null } }),
    ]);

    void audit({
      actorType: 'business', actorId: user.id, actorLabel: user.email,
      action: 'password.reset', targetType: 'business', targetId: user.id,
    });
  },

  async refresh(refreshToken: string) {
    let sub: string;
    let clinicId: string;
    let tv: number;
    try {
      ({ sub, clinicId, tv } = verifyBusinessRefreshToken(refreshToken));
    } catch {
      throw new HttpError(401, 'Invalid refresh token');
    }

    // Re-load the account so the client can fully restore session state, and so
    // deleted accounts or revoked sessions (tokenVersion bumped) can't refresh.
    const user = await prisma.businessUser.findUnique({
      where:   { id: sub },
      include: { clinic: { include: { services: { orderBy: { name: 'asc' } } } } },
    });
    if (!user || user.tokenVersion !== tv) throw new HttpError(401, 'Session expired');

    return {
      businessUser: { id: user.id, email: user.email, fullName: user.fullName, clinicId: user.clinicId, emailVerified: user.emailVerified, notifyMessages: user.notifyMessages, notifyBookings: user.notifyBookings },
      clinic:       user.clinic,
      accessToken:  signBusinessAccessToken(user.id, clinicId, user.tokenVersion),
      refreshToken: signBusinessRefreshToken(user.id, clinicId, user.tokenVersion),
    };
  },

  /** Change a business user's password: revokes other sessions, re-issues this one. */
  async changePassword(businessUserId: string, currentPassword: string, newPassword: string, locale?: SupportedLocale) {
    const user = await prisma.businessUser.findUnique({
      where: { id: businessUserId },
      select: { id: true, clinicId: true, passwordHash: true, email: true, locale: true },
    });
    if (!user) throw new HttpError(404, 'Account not found');
    const ok = await verifyPassword(currentPassword, user.passwordHash);
    if (!ok) throw new HttpError(400, 'Current password is incorrect.');
    const updated = await prisma.businessUser.update({
      where: { id: businessUserId },
      data:  { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
      select: { id: true, clinicId: true, tokenVersion: true },
    });
    emailPasswordChanged(user.email, locale ?? user.locale);
    return {
      accessToken:  signBusinessAccessToken(updated.id, updated.clinicId, updated.tokenVersion),
      refreshToken: signBusinessRefreshToken(updated.id, updated.clinicId, updated.tokenVersion),
    };
  },

  /** Persist the business user's app language (keeps transactional emails localized). */
  async setLocale(businessUserId: string, locale: SupportedLocale) {
    await prisma.businessUser.update({ where: { id: businessUserId }, data: { locale }, select: { id: true } });
  },

  /** Update this business user's per-category notification preferences. */
  async setNotificationPrefs(businessUserId: string, prefs: { notifyMessages?: boolean; notifyBookings?: boolean }) {
    const data: { notifyMessages?: boolean; notifyBookings?: boolean } = {};
    if (prefs.notifyMessages !== undefined) data.notifyMessages = prefs.notifyMessages;
    if (prefs.notifyBookings !== undefined) data.notifyBookings = prefs.notifyBookings;
    return prisma.businessUser.update({
      where: { id: businessUserId },
      data,
      select: { id: true, email: true, fullName: true, clinicId: true, emailVerified: true, notifyMessages: true, notifyBookings: true },
    });
  },

  /** Issue + email a fresh verification code (no-op once verified). */
  async requestEmailVerification(businessUserId: string, localeOverride?: SupportedLocale): Promise<{ devCode?: string }> {
    const user = await prisma.businessUser.findUnique({
      where: { id: businessUserId },
      select: { id: true, email: true, emailVerified: true, locale: true },
    });
    if (!user || user.emailVerified) return {};
    const code = String(randomInt(100000, 1000000));
    const codeHash = await hashPassword(code);
    await prisma.businessEmailVerification.deleteMany({ where: { businessUserId, usedAt: null } });
    await prisma.businessEmailVerification.create({
      data: { businessUserId, codeHash, expiresAt: new Date(Date.now() + 30 * 60_000) },
    });
    await sendVerificationEmail(user.email, code, {
      locale: localeOverride ?? (user.locale as SupportedLocale),
      appPath: 'business-verify-email',
    });
    if (env.NODE_ENV !== 'production') return { devCode: code };
    return {};
  },

  /** Confirm a verification code and mark the business email verified. */
  async confirmEmailVerification(businessUserId: string, code: string, locale?: SupportedLocale): Promise<void> {
    const user = await prisma.businessUser.findUnique({ where: { id: businessUserId }, select: { id: true, emailVerified: true, email: true, locale: true } });
    if (!user) throw new HttpError(404, 'Account not found');
    if (user.emailVerified) return;
    const record = await prisma.businessEmailVerification.findFirst({
      where:   { businessUserId, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) throw new HttpError(400, 'Invalid or expired code.');
    const okCode = await verifyPassword(code, record.codeHash);
    if (!okCode) throw new HttpError(400, 'Invalid or expired code.');
    await prisma.$transaction([
      prisma.businessUser.update({ where: { id: businessUserId }, data: { emailVerified: true } }),
      prisma.businessEmailVerification.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      prisma.businessEmailVerification.deleteMany({ where: { businessUserId, usedAt: null } }),
    ]);

    emailWelcome(user.email, 'business', locale ?? user.locale);
  },
};
