import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import type { CreateVaccineInput, UpdateVaccineInput } from './vaccines.schemas';

export const vaccinesService = {
  /** List all vaccines for the user, optionally filtered by petId */
  async listVaccines(userId: string, petId?: string) {
    if (petId) {
      const pet = await prisma.pet.findFirst({ where: { id: petId, ownerId: userId } });
      if (!pet) throw new HttpError(404, 'Pet not found');
      return prisma.vaccine.findMany({
        where: { petId },
        orderBy: { dueAt: 'asc' },
      });
    }
    return prisma.vaccine.findMany({
      where: { pet: { ownerId: userId } },
      orderBy: { dueAt: 'asc' },
    });
  },

  /** Create a vaccine. Verifies that petId belongs to userId */
  async createVaccine(userId: string, input: CreateVaccineInput) {
    const pet = await prisma.pet.findFirst({ where: { id: input.petId, ownerId: userId } });
    if (!pet) throw new HttpError(404, 'Pet not found');
    return prisma.vaccine.create({
      data: {
        ...input,
        administeredAt: input.administeredAt ? new Date(input.administeredAt) : undefined,
        dueAt:          input.dueAt          ? new Date(input.dueAt)          : undefined,
      },
    });
  },

  /** Update a vaccine. Verifies ownership through the pet relation */
  async updateVaccine(id: string, userId: string, input: UpdateVaccineInput) {
    const existing = await prisma.vaccine.findFirst({
      where: { id, pet: { ownerId: userId } },
    });
    if (!existing) throw new HttpError(404, 'Vaccine not found');
    return prisma.vaccine.update({
      where: { id },
      data: {
        ...input,
        administeredAt: input.administeredAt !== undefined
          ? (input.administeredAt ? new Date(input.administeredAt) : null)
          : undefined,
        dueAt: input.dueAt !== undefined
          ? (input.dueAt ? new Date(input.dueAt) : null)
          : undefined,
      },
    });
  },

  /** Delete a vaccine. Verifies ownership through the pet relation */
  async deleteVaccine(id: string, userId: string) {
    const existing = await prisma.vaccine.findFirst({
      where: { id, pet: { ownerId: userId } },
    });
    if (!existing) throw new HttpError(404, 'Vaccine not found');
    await prisma.vaccine.delete({ where: { id } });
  },
};
