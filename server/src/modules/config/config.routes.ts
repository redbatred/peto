import { Router } from 'express';
import { configService } from './config.service';

const router = Router();

// Public: the consumer + business apps read this to know whether free mode is on
// and the current commission rate. No auth (it is non-sensitive global config).
router.get('/', async (_req, res, next) => {
  try {
    res.json(await configService.get());
  } catch (err) { next(err); }
});

export default router;
