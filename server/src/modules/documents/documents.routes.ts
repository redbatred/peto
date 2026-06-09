import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { documentsService } from './documents.service';
import { createDocumentSchema } from './documents.schemas';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthedRequest, res, next) => {
  try {
    const petId = typeof req.query.petId === 'string' ? req.query.petId : undefined;
    res.json(await documentsService.listDocuments(req.userId!, petId));
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: AuthedRequest, res, next) => {
  try {
    const data = createDocumentSchema.parse(req.body);
    res.status(201).json(await documentsService.createDocument(req.userId!, data));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: AuthedRequest, res, next) => {
  try {
    await documentsService.deleteDocument(req.params.id, req.userId!);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
