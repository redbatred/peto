import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@/prisma/client';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { HttpError } from '@/middleware/error';
import { notifyClinic } from '@/utils/notify';
import { emitToClinic } from '@/realtime/io';
import { RT } from '@/realtime/events';
import { OPEN_STATUSES } from './orderFlow';
import { restoreOrderStock } from './stock';
import { emailOrderPlaced } from '@/utils/orderNotify';

const router = Router();

const PlaceOrderSchema = z.object({
  clinicId: z.string().min(1),
  items: z.array(z.object({
    listingId: z.string().min(1),
    qty: z.number().int().min(1).max(99),
  })).min(1).max(50),
  fulfillment: z.enum(['pickup', 'delivery']).default('pickup'),
  deliveryAddress: z.string().max(300).optional(),
  deliveryLat: z.number().min(-90).max(90).optional(),
  deliveryLng: z.number().min(-180).max(180).optional(),
  paymentMethod: z.enum(['cash', 'card']).default('cash'),
  note: z.string().max(500).optional(),
}).refine((d) => d.fulfillment !== 'delivery' || (d.deliveryAddress && d.deliveryAddress.trim().length > 3), {
  message: 'A delivery address is required for delivery orders.', path: ['deliveryAddress'],
});

// POST /orders — place an order for a store's products.
router.post('/', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { clinicId, items, note, fulfillment, deliveryAddress, deliveryLat, deliveryLng, paymentMethod } = PlaceOrderSchema.parse(req.body);
    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { id: true, name: true, deliveryFeeCents: true, minOrderCents: true } });
    if (!clinic) throw new HttpError(404, 'Store not found');

    // Price the order from the live listings (never trust client prices). The
    // products existing + available here is what proves the store sells.
    const ids = [...new Set(items.map((i) => i.listingId))];
    const listings = await prisma.listing.findMany({ where: { id: { in: ids }, clinicId, available: true } });
    if (listings.length !== ids.length) throw new HttpError(400, 'Some products are no longer available');
    const byId = new Map(listings.map((l) => [l.id, l]));

    const lineItems = items.map((i) => {
      const l = byId.get(i.listingId)!;
      return { listingId: l.id, name: l.name, priceCents: l.priceCents, qty: i.qty };
    });
    const subtotalCents = lineItems.reduce((s, i) => s + i.priceCents * i.qty, 0);

    // Delivery orders honour the store's minimum order + delivery fee.
    const isDelivery = fulfillment === 'delivery';
    if (isDelivery && clinic.minOrderCents != null && subtotalCents < clinic.minOrderCents) {
      throw new HttpError(400, `Minimum order for delivery is not met.`);
    }
    const deliveryFeeCents = isDelivery ? (clinic.deliveryFeeCents ?? 0) : 0;
    const totalCents = subtotalCents + deliveryFeeCents;

    // Reserve stock + create the order atomically. Listings that track stock are
    // decremented with a guarded update (no overselling under concurrency); when
    // stock hits zero the product auto-flips to sold out.
    const order = await prisma.$transaction(async (tx) => {
      for (const it of lineItems) {
        const l = byId.get(it.listingId)!;
        if (l.stock != null) {
          const dec = await tx.listing.updateMany({ where: { id: l.id, stock: { gte: it.qty } }, data: { stock: { decrement: it.qty } } });
          if (dec.count === 0) throw new HttpError(400, `Not enough stock for ${l.name}`);
          await tx.listing.updateMany({ where: { id: l.id, stock: { lte: 0 } }, data: { available: false } });
        }
      }
      return tx.order.create({
        data: {
          clinicId, userId: req.userId!, status: 'pending',
          fulfillment, deliveryAddress: fulfillment === 'delivery' ? deliveryAddress?.trim() : null,
          deliveryLat: fulfillment === 'delivery' ? deliveryLat ?? null : null,
          deliveryLng: fulfillment === 'delivery' ? deliveryLng ?? null : null,
          paymentMethod, deliveryFeeCents,
          totalCents, currency: listings[0].currency, items: lineItems, note,
        },
      });
    });

    const count = lineItems.reduce((s, i) => s + i.qty, 0);
    void notifyClinic(clinicId, 'New order 🛍️', `A customer ordered ${count} item(s).`, { screen: 'orders', orderId: order.id });
    emitToClinic(clinicId, RT.orderNew, { orderId: order.id });
    // Email the customer their order confirmation + line items.
    emailOrderPlaced(order.id);

    res.status(201).json(order);
  } catch (err) { next(err); }
});

// GET /orders — the signed-in customer's orders.
router.get('/', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.userId! },
      orderBy: { createdAt: 'desc' },
      include: { clinic: { select: { id: true, name: true, imageUrl: true } } },
    });
    res.json(orders);
  } catch (err) { next(err); }
});

// GET /orders/:id — one of the customer's orders (for live tracking).
router.get('/:id', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const order = await prisma.order.findFirst({
      where: { id: req.params.id, userId: req.userId! },
      include: { clinic: { select: { id: true, name: true, imageUrl: true } } },
    });
    if (!order) throw new HttpError(404, 'Order not found');
    res.json(order);
  } catch (err) { next(err); }
});

// PATCH /orders/:id/cancel — customer cancels their own (still-open) order.
router.patch('/:id/cancel', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const existing = await prisma.order.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!existing) throw new HttpError(404, 'Order not found');
    // Customers can cancel until it's out for delivery / picked up.
    if (!(['pending', 'confirmed', 'preparing'] as string[]).includes(existing.status)) {
      throw new HttpError(400, 'This order can no longer be cancelled');
    }
    const order = await prisma.order.update({ where: { id: req.params.id }, data: { status: 'canceled' } });
    await restoreOrderStock(existing.items);
    emitToClinic(existing.clinicId, RT.orderUpdated, { orderId: order.id, kind: 'canceled' });
    res.json(order);
  } catch (err) { next(err); }
});

export default router;
