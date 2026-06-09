import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { passportsService } from './passports.service';
import { createPassportSchema } from './passports.schemas';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthedRequest, res, next) => {
  try {
    const passports = await passportsService.listPassports(req.userId!);
    res.json(passports);
  } catch (err) { next(err); }
});

router.get('/:petId', async (req: AuthedRequest, res, next) => {
  try {
    const passport = await passportsService.getPassport(req.userId!, req.params.petId);
    res.json(passport);
  } catch (err) { next(err); }
});

router.post('/', async (req: AuthedRequest, res, next) => {
  try {
    const data     = createPassportSchema.parse(req.body);
    const passport = await passportsService.createPassport(req.userId!, data);
    res.status(201).json(passport);
  } catch (err) { next(err); }
});

export default router;
