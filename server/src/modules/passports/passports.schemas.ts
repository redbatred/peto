import { z } from 'zod';

export const createPassportSchema = z.object({
  petId:    z.string().cuid(),
  issuedBy: z.string().min(1).max(100),
  country:  z.string().min(1).max(100),
});

export type CreatePassportInput = z.infer<typeof createPassportSchema>;
