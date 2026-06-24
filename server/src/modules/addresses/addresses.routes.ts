import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@/prisma/client';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { HttpError } from '@/middleware/error';

const router = Router();

const AddressSchema = z.object({
  label:       z.string().min(1).max(40),
  addressLine: z.string().min(3).max(300),
  city:        z.string().max(120).optional(),
  latitude:    z.number().min(-90).max(90),
  longitude:   z.number().min(-180).max(180),
});

// GET /addresses — the customer's saved delivery addresses.
router.get('/', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const addresses = await prisma.savedAddress.findMany({
      where: { userId: req.userId! },
      orderBy: { createdAt: 'desc' },
    });
    res.json(addresses);
  } catch (err) { next(err); }
});

// POST /addresses — save a new (map-picked, named) address.
router.post('/', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const data = AddressSchema.parse(req.body);
    const address = await prisma.savedAddress.create({ data: { ...data, userId: req.userId! } });
    res.status(201).json(address);
  } catch (err) { next(err); }
});

// DELETE /addresses/:id
router.delete('/:id', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const existing = await prisma.savedAddress.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!existing) throw new HttpError(404, 'Address not found');
    await prisma.savedAddress.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) { next(err); }
});

export default router;
