import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { medicalRecordsService } from './medical-records.service';
import { createMedicalRecordSchema, updateMedicalRecordSchema } from './medical-records.schemas';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthedRequest, res, next) => {
  try {
    const petId = typeof req.query.petId === 'string' ? req.query.petId : undefined;
    const records = await medicalRecordsService.listRecords(req.userId!, petId);
    res.json(records);
  } catch (err) { next(err); }
});

router.post('/', async (req: AuthedRequest, res, next) => {
  try {
    const data = createMedicalRecordSchema.parse(req.body);
    const record = await medicalRecordsService.createRecord(req.userId!, data);
    res.status(201).json(record);
  } catch (err) { next(err); }
});

router.patch('/:id', async (req: AuthedRequest, res, next) => {
  try {
    const data = updateMedicalRecordSchema.parse(req.body);
    const record = await medicalRecordsService.updateRecord(req.params.id, req.userId!, data);
    res.json(record);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req: AuthedRequest, res, next) => {
  try {
    await medicalRecordsService.deleteRecord(req.params.id, req.userId!);
    res.status(204).send();
  } catch (err) { next(err); }
});

export default router;
