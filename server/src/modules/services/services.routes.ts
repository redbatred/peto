import { Router } from 'express';
import { prisma } from '@/prisma/client';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const clinicId = typeof req.query.clinicId === 'string' ? req.query.clinicId : undefined;
    const services = await prisma.service.findMany({
      where: clinicId ? { clinicId } : undefined,
      orderBy: { name: 'asc' },
    });
    res.json(services);
  } catch (err) { next(err); }
});

export default router;
