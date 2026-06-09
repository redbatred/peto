import { z } from 'zod';

export const createPetSchema = z.object({
  name: z.string().min(1).max(80),
  species: z.enum(['dog', 'cat', 'bird', 'rabbit', 'other']),
  gender: z.enum(['male', 'female', 'unknown']),
  breed: z.string().optional(),
  birthDate: z.string().datetime({ offset: true }).optional(),
  weightKg: z.number().positive().optional(),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  photoUrl: z.string().url().optional(),
  microchipId: z.string().optional(),
  notes: z.string().max(500).optional(),
});

export const updatePetSchema = createPetSchema.partial();

export type CreatePetInput = z.infer<typeof createPetSchema>;
export type UpdatePetInput = z.infer<typeof updatePetSchema>;
