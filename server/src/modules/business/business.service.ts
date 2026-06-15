import { randomInt } from 'node:crypto';
import { prisma } from '@/prisma/client';
import { env } from '@/config/env';
import { HttpError } from '@/middleware/error';
import { hashPassword, verifyPassword } from '@/utils/password';
import { sendPasswordResetEmail } from '@/utils/mailer';
import {
  signBusinessAccessToken,
  signBusinessRefreshToken,
  verifyBusinessRefreshToken,
} from '@/utils/jwt';
import type { BusinessRegisterInput, BusinessLoginInput } from './business.schemas';
import { notifyAdmins } from '@/modules/admin/admin.push';
import { audit } from '@/utils/audit';

export const businessService = {
  async register(input: BusinessRegisterInput) {
    const existing = await prisma.businessUser.findUnique({
      where: { email: input.email },
    });
    if (existing) throw new HttpError(409, 'Email already registered');

    const passwordHash = await hashPassword(input.password);

    const result = await prisma.$transaction(async (tx) => {
      const clinic = await tx.clinic.create({
        data: {
          name:        input.clinicName,
          kind:        input.kind,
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
        },
        select: { id: true, email: true, fullName: true, clinicId: true, createdAt: true },
      });
      return { businessUser, clinic };
    });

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
      businessUser: { id: user.id, email: user.email, fullName: user.fullName, clinicId: user.clinicId },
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
  async requestPasswordReset(email: string): Promise<{ devCode?: string }> {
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

      await sendPasswordResetEmail(user.email, code);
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
      businessUser: { id: user.id, email: user.email, fullName: user.fullName, clinicId: user.clinicId },
      clinic:       user.clinic,
      accessToken:  signBusinessAccessToken(user.id, clinicId, user.tokenVersion),
      refreshToken: signBusinessRefreshToken(user.id, clinicId, user.tokenVersion),
    };
  },
};
