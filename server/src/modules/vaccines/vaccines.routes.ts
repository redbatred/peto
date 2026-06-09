import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { vaccinesService } from './vaccines.service';
import { createVaccineSchema, updateVaccineSchema } from './vaccines.schemas';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthedRequest, res, next) => {
  try {
    const petId = typeof req.query.petId === 'string' ? req.query.petId : undefined;
    const vaccines = await vaccinesService.listVaccines(req.userId!, petId);
    res.json(vaccines);
  } catch (err) { next(err); }
});

router.post('/', async (req: AuthedRequest, res, next) => {
  try {
    const data = createVaccineSchema.parse(req.body);
    const vaccine = await vaccinesService.createVaccine(req.userId!, data);
    res.status(201).json(vaccine);
  } catch (err) { next(err); }
});

router.patch('/:id', async (req: AuthedRequest, res, next) => {
  try {
    const data = updateVaccineSchema.parse(req.body);
    const vaccine = await vaccinesService.updateVaccine(req.params.id, req.userId!, data);
    res.json(vaccine);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req: AuthedRequest, res, next) => {
  try {
    await vaccinesService.deleteVaccine(req.params.id, req.userId!);
    res.status(204).send();
  } catch (err) { next(err); }
});

export default router;
