import { z } from 'zod';

export const createAppointmentSchema = z.object({
  petId:     z.string().cuid(),
  clinicId:  z.string().min(1),
  serviceId: z.string().min(1),
  type:      z.enum(['vet', 'grooming']),
  startsAt:  z.string().datetime({ offset: true }),
  notes:     z.string().max(500).optional(),
  // Initial status (pending/confirmed) is derived server-side from the clinic's
  // autoConfirm setting; endsAt is computed from service.durationMin.
});

// Consumers may only edit their own notes. Status outcomes (completed/no_show)
// are clinic-only; cancellation and reschedule have their own endpoints.
export const updateNotesSchema = z.object({
  notes: z.string().max(500).optional(),
});

export const cancelAppointmentSchema = z.object({
  reason: z.string().max(300).optional(),
});

export const rescheduleAppointmentSchema = z.object({
  startsAt: z.string().datetime({ offset: true }),
});

export type CreateAppointmentInput     = z.infer<typeof createAppointmentSchema>;
export type UpdateNotesInput           = z.infer<typeof updateNotesSchema>;
export type CancelAppointmentInput     = z.infer<typeof cancelAppointmentSchema>;
export type RescheduleAppointmentInput = z.infer<typeof rescheduleAppointmentSchema>;
