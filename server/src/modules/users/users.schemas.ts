import { z } from 'zod';
import { localeSchema } from '@/utils/locale';

export const updateProfileSchema = z.object({
  fullName:  z.string().min(1).max(120).optional(),
  email:     z.string().email().optional(),
  phone:     z.string().max(30).optional().nullable(),
  avatarUrl: z.string().url().max(2048).optional().nullable(),
  locale:    localeSchema.optional(),
  notifyMessages: z.boolean().optional(),
  notifyBookings: z.boolean().optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword:     z.string().min(8).max(72),
});

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
