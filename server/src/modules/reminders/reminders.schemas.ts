import { z } from 'zod';

export const createReminderSchema = z.object({
  petId:  z.string().cuid(),
  kind:   z.enum(['vaccine', 'medication', 'appointment', 'grooming', 'custom']),
  title:  z.string().min(1).max(200),
  dueAt:  z.string().datetime({ offset: true }),
  status: z.enum(['upcoming', 'overdue', 'done']).default('upcoming'),
  notes:  z.string().max(500).optional(),
});

// petId cannot change on update
export const updateReminderSchema = createReminderSchema.omit({ petId: true }).partial();

export type CreateReminderInput = z.infer<typeof createReminderSchema>;
export type UpdateReminderInput = z.infer<typeof updateReminderSchema>;
