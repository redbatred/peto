import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import { deleteUploadByUrl } from '@/modules/uploads/uploads.routes';
import type { CreateDocumentInput } from './documents.schemas';

export const documentsService = {
  async listDocuments(userId: string, petId?: string) {
    if (petId) {
      const pet = await prisma.pet.findFirst({ where: { id: petId, ownerId: userId } });
      if (!pet) throw new HttpError(404, 'Pet not found');
    }
    const where = petId
      ? { petId, pet: { ownerId: userId } }
      : { pet: { ownerId: userId } };
    return prisma.petDocument.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  },

  async createDocument(userId: string, data: CreateDocumentInput) {
    const pet = await prisma.pet.findFirst({ where: { id: data.petId, ownerId: userId } });
    if (!pet) throw new HttpError(404, 'Pet not found');
    return prisma.petDocument.create({ data });
  },

  async deleteDocument(id: string, userId: string) {
    const doc = await prisma.petDocument.findFirst({
      where: { id, pet: { ownerId: userId } },
    });
    if (!doc) throw new HttpError(404, 'Document not found');
    await prisma.petDocument.delete({ where: { id } });
    // Reclaim disk: remove the underlying file once the record is gone.
    deleteUploadByUrl(doc.fileUrl);
  },
};
