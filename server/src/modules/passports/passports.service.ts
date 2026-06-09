import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import type { CreatePassportInput } from './passports.schemas';

function generatePassportNumber(): string {
  const year   = new Date().getFullYear();
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `PT-${year}-${suffix}`;
}

export const passportsService = {
  async listPassports(userId: string) {
    return prisma.petPassport.findMany({
      where: { pet: { ownerId: userId } },
    });
  },

  async getPassport(userId: string, petId: string) {
    const passport = await prisma.petPassport.findFirst({
      where: { petId, pet: { ownerId: userId } },
    });
    if (!passport) throw new HttpError(404, 'Passport not found');
    return passport;
  },

  async createPassport(userId: string, input: CreatePassportInput) {
    const pet = await prisma.pet.findFirst({ where: { id: input.petId, ownerId: userId } });
    if (!pet) throw new HttpError(404, 'Pet not found');

    const existing = await prisma.petPassport.findUnique({ where: { petId: input.petId } });
    if (existing) throw new HttpError(409, 'Passport already exists');

    return prisma.petPassport.create({
      data: {
        petId:          input.petId,
        passportNumber: generatePassportNumber(),
        issuedAt:       new Date(),
        issuedBy:       input.issuedBy,
        country:        input.country,
      },
    });
  },
};
