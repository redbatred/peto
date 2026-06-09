import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import type { CreateReminderInput, UpdateReminderInput } from './reminders.schemas';

export const remindersService = {
  async listReminders(userId: string, petId?: string) {
    if (petId) {
      const pet = await prisma.pet.findFirst({ where: { id: petId, ownerId: userId } });
      if (!pet) throw new HttpError(404, 'Pet not found');
      return prisma.reminder.findMany({
        where: { petId },
        orderBy: { dueAt: 'asc' },
      });
    }
    return prisma.reminder.findMany({
      where: { pet: { ownerId: userId } },
      orderBy: { dueAt: 'asc' },
    });
  },

  async createReminder(userId: string, input: CreateReminderInput) {
    const pet = await prisma.pet.findFirst({ where: { id: input.petId, ownerId: userId } });
    if (!pet) throw new HttpError(404, 'Pet not found');
    return prisma.reminder.create({
      data: { ...input, dueAt: new Date(input.dueAt) },
    });
  },

  async updateReminder(id: string, userId: string, input: UpdateReminderInput) {
    const existing = await prisma.reminder.findFirst({
      where: { id, pet: { ownerId: userId } },
    });
    if (!existing) throw new HttpError(404, 'Reminder not found');
    return prisma.reminder.update({
      where: { id },
      data: {
        ...input,
        // dueAt is required in the schema; only update it when a value is given.
        dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
      },
    });
  },

  async deleteReminder(id: string, userId: string) {
    const existing = await prisma.reminder.findFirst({
      where: { id, pet: { ownerId: userId } },
    });
    if (!existing) throw new HttpError(404, 'Reminder not found');
    await prisma.reminder.delete({ where: { id } });
  },
};
