import { z } from 'zod';

export const createVaccineSchema = z.object({
  petId:          z.string().cuid(),
  name:           z.string().min(1).max(100),
  status:         z.enum(['upcoming', 'completed', 'overdue']),
  administeredAt: z.string().datetime({ offset: true }).optional(),
  dueAt:          z.string().datetime({ offset: true }).optional(),
  clinicId:       z.string().cuid().optional(),
  batchNumber:    z.string().max(100).optional(),
});

// petId cannot change on update
export const updateVaccineSchema = createVaccineSchema.omit({ petId: true }).partial();

export type CreateVaccineInput = z.infer<typeof createVaccineSchema>;
export type UpdateVaccineInput = z.infer<typeof updateVaccineSchema>;
