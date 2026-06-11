import { z } from 'zod';
import { prisma } from '@/prisma/client';
import { notifyAdmins } from '@/modules/admin/admin.push';

export const reportSchema = z.object({
  targetType: z.enum(['message', 'review', 'conversation', 'user', 'clinic']),
  targetId:   z.string().min(1),
  reason:     z.enum(['spam', 'harassment', 'inappropriate', 'other']),
  note:       z.string().max(1000).optional(),
});
export type ReportInput = z.infer<typeof reportSchema>;

export const moderationService = {
  /** Records a moderation report for review. */
  async createReport(reporterType: 'user' | 'business', reporterId: string, input: ReportInput) {
    const report = await prisma.report.create({
      data: {
        reporterType,
        reporterId,
        targetType: input.targetType,
        targetId:   input.targetId,
        reason:     input.reason,
        note:       input.note,
      },
      select: { id: true, createdAt: true },
    });

    void notifyAdmins({
      title: 'New report filed',
      body: `A ${input.targetType} was reported for ${input.reason}.`,
      type: 'report',
      url: '/reports',
      tag: 'report',
    });

    return report;
  },
};
