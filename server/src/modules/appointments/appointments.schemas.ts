import { z } from 'zod';

export const createAppointmentSchema = z.object({
  petId:     z.string().cuid(),
  clinicId:  z.string().min(1),
  serviceId: z.string().min(1),
  type:      z.enum(['vet', 'grooming']),
  startsAt:  z.string().datetime({ offset: true }),
  notes:     z.string().max(500).optional(),
  // status defaults to 'upcoming'; endsAt computed server-side from service.durationMin
});

export const updateAppointmentSchema = z.object({
  status: z.enum(['upcoming', 'completed', 'canceled', 'no_show']),
  notes:  z.string().max(500).optional(),
}).partial();

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentInput = z.infer<typeof updateAppointmentSchema>;
