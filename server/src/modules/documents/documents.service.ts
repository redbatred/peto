import { prisma } from '@/prisma/client';
import type { CreateDocumentInput } from './documents.schemas';

export const documentsService = {
  async listDocuments(userId: string, petId?: string) {
    if (petId) {
      const pet = await prisma.pet.findFirst({ where: { id: petId, ownerId: userId } });
      if (!pet) throw Object.assign(new Error('Not found'), { status: 404 });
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
    if (!pet) throw Object.assign(new Error('Pet not found'), { status: 404 });
    return prisma.petDocument.create({ data });
  },

  async deleteDocument(id: string, userId: string) {
    const doc = await prisma.petDocument.findFirst({
      where: { id, pet: { ownerId: userId } },
    });
    if (!doc) throw Object.assign(new Error('Not found'), { status: 404 });
    await prisma.petDocument.delete({ where: { id } });
  },
};
