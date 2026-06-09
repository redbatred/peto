import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { appointmentsService } from './appointments.service';
import { createAppointmentSchema, updateAppointmentSchema } from './appointments.schemas';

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
    const appointment = await appointmentsService.createAppointment(req.userId!, data);
    res.status(201).json(appointment);
  } catch (err) { next(err); }
});

router.patch('/:id', async (req: AuthedRequest, res, next) => {
  try {
    const data = updateAppointmentSchema.parse(req.body);
    const appointment = await appointmentsService.updateAppointment(req.params.id, req.userId!, data);
    res.json(appointment);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req: AuthedRequest, res, next) => {
  try {
    await appointmentsService.deleteAppointment(req.params.id, req.userId!);
    res.status(204).send();
  } catch (err) { next(err); }
});

router.patch('/:id/cancel', async (req: AuthedRequest, res, next) => {
  try {
    const appointment = await appointmentsService.cancelAppointment(req.params.id, req.userId!);
    res.json(appointment);
  } catch (err) { next(err); }
});

export default router;
