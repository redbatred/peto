import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { petsService } from './pets.service';
import { createPetSchema, updatePetSchema } from './pets.schemas';

const router = Router();

// All pet routes require a valid access token
router.use(requireAuth);

router.get('/', async (req: AuthedRequest, res, next) => {
  try {
    const pets = await petsService.listPets(req.userId!);
    res.json(pets);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: AuthedRequest, res, next) => {
  try {
    const data = createPetSchema.parse(req.body);
    const pet = await petsService.createPet(req.userId!, data);
    res.status(201).json(pet);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: AuthedRequest, res, next) => {
  try {
    const pet = await petsService.getPet(req.params.id, req.userId!);
    res.json(pet);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req: AuthedRequest, res, next) => {
  try {
    const data = updatePetSchema.parse(req.body);
    const pet = await petsService.updatePet(req.params.id, req.userId!, data);
    res.json(pet);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: AuthedRequest, res, next) => {
  try {
    await petsService.deletePet(req.params.id, req.userId!);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
