import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import type { CreatePetInput, UpdatePetInput } from './pets.schemas';

const PET_COLORS = [
  '#16B3A6', '#7B6DFF', '#FF8A65',
  '#4DB6AC', '#FF7043', '#5C6BC0', '#66BB6A',
];

function randomColor(): string {
  return PET_COLORS[Math.floor(Math.random() * PET_COLORS.length)];
}

export const petsService = {
  listPets(ownerId: string) {
    return prisma.pet.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'asc' },
    });
  },

  async getPet(id: string, ownerId: string) {
    const pet = await prisma.pet.findFirst({ where: { id, ownerId } });
    if (!pet) throw new HttpError(404, 'Pet not found');
    return pet;
  },

  createPet(ownerId: string, input: CreatePetInput) {
    return prisma.pet.create({
      data: {
        ...input,
        ownerId,
        colorHex: input.colorHex ?? randomColor(),
        birthDate: input.birthDate ? new Date(input.birthDate) : undefined,
      },
    });
  },

  async updatePet(id: string, ownerId: string, input: UpdatePetInput) {
    const existing = await prisma.pet.findFirst({ where: { id, ownerId } });
    if (!existing) throw new HttpError(404, 'Pet not found');
    return prisma.pet.update({
      where: { id },
      data: {
        ...input,
        // Explicit null clears the field; undefined leaves it unchanged
        birthDate: input.birthDate !== undefined
          ? (input.birthDate ? new Date(input.birthDate) : null)
          : undefined,
      },
    });
  },

  async deletePet(id: string, ownerId: string) {
    const existing = await prisma.pet.findFirst({ where: { id, ownerId } });
    if (!existing) throw new HttpError(404, 'Pet not found');
    await prisma.pet.delete({ where: { id } });
  },
};
