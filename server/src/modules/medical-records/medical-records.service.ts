import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import type { CreateMedicalRecordInput, UpdateMedicalRecordInput } from './medical-records.schemas';

export const medicalRecordsService = {
  async listRecords(userId: string, petId?: string) {
    if (petId) {
      const pet = await prisma.pet.findFirst({ where: { id: petId, ownerId: userId } });
      if (!pet) throw new HttpError(404, 'Pet not found');
      return prisma.medicalRecord.findMany({
        where: { petId },
        orderBy: { date: 'desc' },
      });
    }
    return prisma.medicalRecord.findMany({
      where: { pet: { ownerId: userId } },
      orderBy: { date: 'desc' },
    });
  },

  async createRecord(userId: string, input: CreateMedicalRecordInput) {
    const pet = await prisma.pet.findFirst({ where: { id: input.petId, ownerId: userId } });
    if (!pet) throw new HttpError(404, 'Pet not found');
    return prisma.medicalRecord.create({
      data: {
        petId:    input.petId,
        kind:     input.kind,
        title:    input.title,
        date:     new Date(input.date),
        clinicId: input.clinicId,
        vetName:  input.vetName,
        summary:  input.summary,
      },
    });
  },

  async updateRecord(id: string, userId: string, input: UpdateMedicalRecordInput) {
    const existing = await prisma.medicalRecord.findFirst({
      where: { id, pet: { ownerId: userId } },
    });
    if (!existing) throw new HttpError(404, 'Medical record not found');
    return prisma.medicalRecord.update({
      where: { id },
      data: {
        ...input,
        date: input.date !== undefined ? new Date(input.date) : undefined,
      },
    });
  },

  async deleteRecord(id: string, userId: string) {
    const existing = await prisma.medicalRecord.findFirst({
      where: { id, pet: { ownerId: userId } },
    });
    if (!existing) throw new HttpError(404, 'Medical record not found');
    await prisma.medicalRecord.delete({ where: { id } });
  },
};
