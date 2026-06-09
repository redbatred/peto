import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import type { UpdateProfileInput } from './users.schemas';

/** Public user fields returned to the client (never includes passwordHash). */
const publicUserSelect = {
  id:        true,
  email:     true,
  fullName:  true,
  phone:     true,
  avatarUrl: true,
  locale:    true,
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
    if (input.email) {
      const existing = await prisma.user.findUnique({ where: { email: input.email } });
      if (existing && existing.id !== userId) {
        throw new HttpError(409, 'Email already in use');
      }
    }

    return prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.fullName  !== undefined && { fullName:  input.fullName  }),
        ...(input.email     !== undefined && { email:     input.email     }),
        ...(input.phone     !== undefined && { phone:     input.phone     }),
        ...(input.avatarUrl !== undefined && { avatarUrl: input.avatarUrl }),
        ...(input.locale    !== undefined && { locale:    input.locale    }),
      },
      select: publicUserSelect,
    });
  },
};
