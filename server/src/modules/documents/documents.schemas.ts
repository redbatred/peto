import { z } from 'zod';

export const createDocumentSchema = z.object({
  petId:     z.string().cuid(),
  name:      z.string().min(1).max(100),
  fileUrl:   z.string().min(1),
  mimeType:  z.string().min(1),
  sizeBytes: z.number().int().positive(),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
