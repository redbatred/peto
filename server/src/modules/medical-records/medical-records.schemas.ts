import { z } from 'zod';

export const createMedicalRecordSchema = z.object({
  petId:    z.string().cuid(),
  kind:     z.enum(['checkup', 'vaccination', 'surgery', 'dental', 'deworming', 'allergy', 'medication', 'other']),
  title:    z.string().min(1).max(100),
  date:     z.string().datetime({ offset: true }),
  clinicId: z.string().min(1).optional(),
  vetName:  z.string().max(100).optional(),
  summary:  z.string().max(500).optional(),
});

export const updateMedicalRecordSchema = createMedicalRecordSchema
  .omit({ petId: true })
  .partial();

export type CreateMedicalRecordInput = z.infer<typeof createMedicalRecordSchema>;
export type UpdateMedicalRecordInput = z.infer<typeof updateMedicalRecordSchema>;
