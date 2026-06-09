import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { remindersService } from './reminders.service';
import { createReminderSchema, updateReminderSchema } from './reminders.schemas';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthedRequest, res, next) => {
  try {
    const petId = typeof req.query.petId === 'string' ? req.query.petId : undefined;
    const reminders = await remindersService.listReminders(req.userId!, petId);
    res.json(reminders);
  } catch (err) { next(err); }
});

router.post('/', async (req: AuthedRequest, res, next) => {
  try {
    const data = createReminderSchema.parse(req.body);
    const reminder = await remindersService.createReminder(req.userId!, data);
    res.status(201).json(reminder);
  } catch (err) { next(err); }
});

router.patch('/:id', async (req: AuthedRequest, res, next) => {
  try {
    const data = updateReminderSchema.parse(req.body);
    const reminder = await remindersService.updateReminder(req.params.id, req.userId!, data);
    res.json(reminder);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req: AuthedRequest, res, next) => {
  try {
    await remindersService.deleteReminder(req.params.id, req.userId!);
    res.status(204).send();
  } catch (err) { next(err); }
});

export default router;
