import { Router } from 'express';
import { prisma } from '@/prisma/client';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { localeFromRequest } from '@/utils/locale';
import { appointmentsService } from './appointments.service';
import {
  createAppointmentSchema,
  updateNotesSchema,
  cancelAppointmentSchema,
  rescheduleAppointmentSchema,
} from './appointments.schemas';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthedRequest, res, next) => {
  try {
    const petId = typeof req.query.petId === 'string' ? req.query.petId : undefined;
    const appointments = await appointmentsService.listAppointments(req.userId!, petId);
    res.json(appointments);
  } catch (err) { next(err); }
});

router.post('/', async (req: AuthedRequest, res, next) => {
  try {
    const data = createAppointmentSchema.parse(req.body);
    const appointment = await appointmentsService.createAppointment(req.userId!, data, localeFromRequest(req));
    res.status(201).json(appointment);
  } catch (err) { next(err); }
});

// Notes only. Status outcomes are clinic-only; cancel / reschedule are below.
router.patch('/:id/notes', async (req: AuthedRequest, res, next) => {
  try {
    const data = updateNotesSchema.parse(req.body);
    const appointment = await appointmentsService.updateNotes(req.params.id, req.userId!, data);
    res.json(appointment);
  } catch (err) { next(err); }
});

router.patch('/:id/reschedule', async (req: AuthedRequest, res, next) => {
  try {
    const { startsAt } = rescheduleAppointmentSchema.parse(req.body);
    const appointment = await appointmentsService.rescheduleAppointment(req.params.id, req.userId!, startsAt, localeFromRequest(req));
    res.json(appointment);
  } catch (err) { next(err); }
});

router.patch('/:id/cancel', async (req: AuthedRequest, res, next) => {
  try {
    const { reason } = cancelAppointmentSchema.parse(req.body ?? {});
    const appointment = await appointmentsService.cancelAppointment(req.params.id, req.userId!, reason, localeFromRequest(req));
    res.json(appointment);
  } catch (err) { next(err); }
});

// Status-history timeline for one of the owner's own appointments.
router.get('/:id/events', async (req: AuthedRequest, res, next) => {
  try {
    const owned = await prisma.appointment.findFirst({
      where: { id: req.params.id, pet: { ownerId: req.userId! } },
      select: { id: true },
    });
    if (!owned) return res.status(404).json({ error: 'Appointment not found' });
    const events = await prisma.appointmentEvent.findMany({
      where:   { appointmentId: req.params.id },
      orderBy: { createdAt: 'asc' },
    });
    res.json(events);
  } catch (err) { next(err); }
});

export default router;
