import { Prisma } from '@prisma/client';
import { prisma } from '@/prisma/client';
import { configService } from '@/modules/config/config.service';
import { HttpError } from '@/middleware/error';

/** A money amount in minor units (cents/qindarka), tagged with its currency. */
export interface MoneyByCurrency {
  currency: string;
  cents: number;
}

/** Sum `{ currency, cents }` rows into one entry per currency, largest first. */
function sumByCurrency(rows: { currency: string; cents: number }[]): MoneyByCurrency[] {
  const totals = new Map<string, number>();
  for (const r of rows) totals.set(r.currency, (totals.get(r.currency) ?? 0) + r.cents);
  return [...totals.entries()]
    .map(([currency, cents]) => ({ currency, cents }))
    .filter((m) => m.cents !== 0)
    .sort((a, b) => b.cents - a.cents);
}

/** Shape of an appointment that can accrue commission (only what we need). */
interface Accruable {
  id: string;
  clinicId: string;
  status: string;
  service: { priceCents: number; currency: string };
}

function toStatementDTO(s: {
  id: string; currency: string; totalCents: number; status: string;
  periodStart: Date; periodEnd: Date; issuedAt: Date; paidAt: Date | null; paidNote: string | null;
}) {
  return {
    id: s.id,
    currency: s.currency,
    totalCents: s.totalCents,
    status: s.status,
    periodStart: s.periodStart,
    periodEnd: s.periodEnd,
    issuedAt: s.issuedAt,
    paidAt: s.paidAt,
    paidNote: s.paidNote,
  };
}

export const commissionService = {
  /**
   * Idempotently accrue commission for a COMPLETED booking. No-op when free mode
   * is on, the rate is 0, the service is free, or an entry already exists. The
   * rate/basis/currency are snapshotted so later config changes never rewrite it.
   */
  async accrueForAppointment(appt: Accruable): Promise<void> {
    if (appt.status !== 'completed') return;
    const { freeMode, commissionPct } = await configService.get();
    if (freeMode || commissionPct <= 0) return;
    const basisCents = appt.service.priceCents;
    if (basisCents <= 0) return;
    const amountCents = Math.round((basisCents * commissionPct) / 100);
    if (amountCents <= 0) return;

    // Idempotent + race-safe: skip if one already exists, and if two callers
    // (the inline accrual + a reconcile) create concurrently, the loser swallows
    // the unique-constraint violation rather than double-billing or throwing.
    const existing = await prisma.commissionEntry.findUnique({ where: { appointmentId: appt.id }, select: { id: true } });
    if (existing) return;
    // If the booking was already paid in the app, the commission is collected via
    // that payment, so it accrues as already-settled (kept out of statements).
    const payment = await prisma.bookingPayment.findUnique({ where: { appointmentId: appt.id }, select: { status: true } });
    const status = payment?.status === 'succeeded' ? 'settled_in_app' : 'pending';
    try {
      await prisma.commissionEntry.create({
        data: {
          clinicId: appt.clinicId,
          appointmentId: appt.id,
          basisCents,
          pct: commissionPct,
          amountCents,
          currency: appt.service.currency,
          status,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return;
      throw err;
    }
  },

  /**
   * Safety net: accrue any completed bookings for a clinic that are missing an
   * entry (e.g. if the inline accrual was lost). Idempotent. Returns how many it
   * back-filled. Called before issuing a statement.
   */
  async reconcileClinic(clinicId: string): Promise<number> {
    const missing = await prisma.appointment.findMany({
      where: { clinicId, status: 'completed', commissionEntry: null },
      select: { id: true, clinicId: true, status: true, service: { select: { priceCents: true, currency: true } } },
    });
    for (const a of missing) await this.accrueForAppointment(a);
    return missing.length;
  },

  /** Business-facing summary for a clinic: what's owed, this month, history. */
  async clinicSummary(clinicId: string) {
    const { commissionPct, freeMode } = await configService.get();
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [pending, issuedStatements, paidStatements, monthEntries, recent] = await Promise.all([
      prisma.commissionEntry.findMany({ where: { clinicId, status: 'pending' }, select: { currency: true, amountCents: true } }),
      prisma.statement.findMany({ where: { clinicId, status: 'issued' }, orderBy: { issuedAt: 'desc' } }),
      prisma.statement.findMany({ where: { clinicId, status: 'paid' }, orderBy: { paidAt: 'desc' }, take: 12 }),
      prisma.commissionEntry.findMany({ where: { clinicId, createdAt: { gte: monthStart } }, select: { currency: true, amountCents: true } }),
      prisma.commissionEntry.findMany({
        where: { clinicId },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true, amountCents: true, basisCents: true, pct: true, currency: true, status: true, createdAt: true,
          appointment: { select: { startsAt: true, service: { select: { name: true } }, pet: { select: { name: true } } } },
        },
      }),
    ]);

    const outstanding = sumByCurrency([
      ...pending.map((e) => ({ currency: e.currency, cents: e.amountCents })),
      ...issuedStatements.map((s) => ({ currency: s.currency, cents: s.totalCents })),
    ]);

    return {
      commissionPct,
      freeMode,
      outstanding,
      pendingThisMonth: sumByCurrency(monthEntries.map((e) => ({ currency: e.currency, cents: e.amountCents }))),
      lifetimePaid: sumByCurrency(paidStatements.map((s) => ({ currency: s.currency, cents: s.totalCents }))),
      statements: [...issuedStatements, ...paidStatements].map(toStatementDTO),
      recentEntries: recent.map((e) => ({
        id: e.id,
        amountCents: e.amountCents,
        basisCents: e.basisCents,
        pct: e.pct,
        currency: e.currency,
        status: e.status,
        createdAt: e.createdAt,
        serviceName: e.appointment?.service?.name ?? null,
        petName: e.appointment?.pet?.name ?? null,
        startsAt: e.appointment?.startsAt ?? null,
      })),
    };
  },

  /**
   * Roll all currently-pending commission for a clinic into per-currency
   * statements (reconciling first so nothing is missed). Moves the entries to
   * `billed`. Returns the created statements.
   */
  async issueForClinic(clinicId: string) {
    await this.reconcileClinic(clinicId);
    const pending = await prisma.commissionEntry.findMany({
      where: { clinicId, status: 'pending' },
      select: { id: true, currency: true, amountCents: true, createdAt: true },
    });
    if (pending.length === 0) return { statements: [] as { id: string; currency: string; totalCents: number }[] };

    const byCurrency = new Map<string, typeof pending>();
    for (const e of pending) {
      const arr = byCurrency.get(e.currency) ?? [];
      arr.push(e);
      byCurrency.set(e.currency, arr);
    }

    const created: { id: string; currency: string; totalCents: number }[] = [];
    for (const [currency, entries] of byCurrency) {
      const totalCents = entries.reduce((sum, e) => sum + e.amountCents, 0);
      const times = entries.map((e) => e.createdAt.getTime());
      const periodStart = new Date(Math.min(...times));
      const periodEnd = new Date(Math.max(...times));
      const statement = await prisma.$transaction(async (tx) => {
        const st = await tx.statement.create({
          data: { clinicId, currency, totalCents, periodStart, periodEnd, status: 'issued' },
        });
        await tx.commissionEntry.updateMany({
          where: { id: { in: entries.map((e) => e.id) } },
          data: { status: 'billed', statementId: st.id },
        });
        return st;
      });
      created.push({ id: statement.id, currency, totalCents });
    }
    return { statements: created };
  },

  /**
   * Mark a booking's commission as collected in-app, so it drops out of the
   * clinic's monthly statement. If the entry doesn't exist yet (booking not
   * completed), `accrueForAppointment` will later create it already-settled
   * because a succeeded payment exists. Idempotent.
   */
  async settleInAppForAppointment(appointmentId: string): Promise<void> {
    await prisma.commissionEntry.updateMany({
      where: { appointmentId, status: 'pending' },
      data: { status: 'settled_in_app' },
    });
  },

  /**
   * Reverse a booking's commission when its in-app payment is refunded: void any
   * entry that hasn't already been issued on a statement. Idempotent.
   */
  async voidForAppointment(appointmentId: string): Promise<void> {
    await prisma.commissionEntry.updateMany({
      where: { appointmentId, status: { in: ['pending', 'settled_in_app'] } },
      data: { status: 'void' },
    });
  },

  /** Mark a statement as paid (Phase 1: manual / out-of-band settlement). */
  async markStatementPaid(statementId: string, note?: string) {
    const st = await prisma.statement.findUnique({ where: { id: statementId } });
    if (!st) throw new HttpError(404, 'Statement not found');
    if (st.status === 'paid') return st;
    if (st.status === 'void') throw new HttpError(409, 'Statement is void');
    return prisma.statement.update({
      where: { id: statementId },
      data: { status: 'paid', paidAt: new Date(), paidNote: note ?? null },
    });
  },

  /** Admin overview: every clinic with commission activity + platform totals. */
  async adminOverview() {
    const [pendingGroups, issuedGroups, paidGroups] = await Promise.all([
      prisma.commissionEntry.groupBy({ by: ['clinicId', 'currency'], where: { status: 'pending' }, _sum: { amountCents: true }, _count: true }),
      prisma.statement.groupBy({ by: ['clinicId', 'currency'], where: { status: 'issued' }, _sum: { totalCents: true }, _count: true }),
      prisma.statement.groupBy({ by: ['clinicId', 'currency'], where: { status: 'paid' }, _sum: { totalCents: true } }),
    ]);

    const clinicIds = [...new Set([...pendingGroups, ...issuedGroups, ...paidGroups].map((g) => g.clinicId))];
    const clinics = await prisma.clinic.findMany({ where: { id: { in: clinicIds } }, select: { id: true, name: true } });
    const nameOf = new Map(clinics.map((c) => [c.id, c.name]));

    const byClinic = new Map<string, { clinicId: string; clinicName: string; outstanding: { currency: string; cents: number }[]; pendingCount: number; issuedCount: number }>();
    const ensure = (clinicId: string) => {
      let row = byClinic.get(clinicId);
      if (!row) {
        row = { clinicId, clinicName: nameOf.get(clinicId) ?? 'Unknown', outstanding: [], pendingCount: 0, issuedCount: 0 };
        byClinic.set(clinicId, row);
      }
      return row;
    };
    for (const g of pendingGroups) {
      const row = ensure(g.clinicId);
      row.outstanding.push({ currency: g.currency, cents: g._sum.amountCents ?? 0 });
      row.pendingCount += g._count;
    }
    for (const g of issuedGroups) {
      const row = ensure(g.clinicId);
      row.outstanding.push({ currency: g.currency, cents: g._sum.totalCents ?? 0 });
      row.issuedCount += g._count;
    }

    const clinicRows = [...byClinic.values()]
      .map((r) => ({ ...r, outstanding: sumByCurrency(r.outstanding) }))
      .sort((a, b) => (b.outstanding[0]?.cents ?? 0) - (a.outstanding[0]?.cents ?? 0));

    return {
      totals: {
        outstanding: sumByCurrency([
          ...pendingGroups.map((g) => ({ currency: g.currency, cents: g._sum.amountCents ?? 0 })),
          ...issuedGroups.map((g) => ({ currency: g.currency, cents: g._sum.totalCents ?? 0 })),
        ]),
        collected: sumByCurrency(paidGroups.map((g) => ({ currency: g.currency, cents: g._sum.totalCents ?? 0 }))),
      },
      clinics: clinicRows,
    };
  },

  /** Admin detail for one clinic: summary + statements + recent entries. */
  async adminClinicLedger(clinicId: string) {
    const clinic = await prisma.clinic.findUnique({ where: { id: clinicId }, select: { id: true, name: true } });
    if (!clinic) throw new HttpError(404, 'Clinic not found');
    const summary = await this.clinicSummary(clinicId);
    return { clinic, ...summary };
  },
};
