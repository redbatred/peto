import { prisma } from '@/prisma/client';

export interface OrderLine { listingId: string; qty: number }

/**
 * Return reserved stock to listings after an order is cancelled. Only listings
 * that track stock (stock !== null) are touched; restoring also lifts the
 * auto-applied "sold out" flag.
 */
export async function restoreOrderStock(items: unknown): Promise<void> {
  const lines = (Array.isArray(items) ? items : []) as OrderLine[];
  for (const it of lines) {
    const l = await prisma.listing.findUnique({ where: { id: it.listingId }, select: { id: true, stock: true } });
    if (l && l.stock != null) {
      await prisma.listing.update({ where: { id: l.id }, data: { stock: { increment: it.qty }, available: true } });
    }
  }
}
