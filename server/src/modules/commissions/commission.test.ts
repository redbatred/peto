import { describe, it, expect } from 'vitest';
import { api, registerUser, registerBusiness, bearer } from '@/test/helpers';
import { prisma } from '@/prisma/client';
import { configService } from '@/modules/config/config.service';
import { commissionService } from '@/modules/commissions/commission.service';

/** Clinic + priced service + a customer with a pet. */
async function scenario(prefix: string, priceCents = 2000, currency = 'ALL') {
  const { token: bizToken, clinic } = await registerBusiness(`${prefix}-biz@test.dev`);
  const svc = await api.post('/api/business/services').set(bearer(bizToken)).send({
    name: 'Checkup', category: 'consultation', durationMin: 30, priceCents, currency,
  });
  const { token: userToken } = await registerUser(`${prefix}-user@test.dev`);
  const pet = await api.post('/api/pets').set(bearer(userToken)).send({ name: 'Rex', species: 'dog', gender: 'male' });
  return { bizToken, userToken, clinicId: clinic.id, serviceId: svc.body.id as string, petId: pet.body.id as string };
}

async function bookAndComplete(s: Awaited<ReturnType<typeof scenario>>) {
  const res = await api.post('/api/appointments').set(bearer(s.userToken)).send({
    petId: s.petId, clinicId: s.clinicId, serviceId: s.serviceId, type: 'vet', startsAt: '2999-01-01T10:00:00.000Z',
  });
  await api.patch(`/api/business/bookings/${res.body.id}/status`).set(bearer(s.bizToken)).send({ status: 'completed' });
  return res.body.id as string;
}

/** The inline accrual is fire-and-forget; poll briefly for the entry. */
async function waitForEntry(appointmentId: string, tries = 20) {
  for (let i = 0; i < tries; i++) {
    const e = await prisma.commissionEntry.findUnique({ where: { appointmentId } });
    if (e) return e;
    await new Promise((r) => setTimeout(r, 25));
  }
  return null;
}

describe('commission ledger', () => {
  it('accrues commission when a booking completes (basis * commissionPct)', async () => {
    const s = await scenario('accrue');
    const apptId = await bookAndComplete(s);
    const entry = await waitForEntry(apptId);
    expect(entry).toBeTruthy();
    expect(entry!.amountCents).toBe(200); // 2000 * 10%
    expect(entry!.basisCents).toBe(2000);
    expect(entry!.pct).toBe(10);
    expect(entry!.currency).toBe('ALL');
    expect(entry!.status).toBe('pending');
  });

  it('is idempotent: re-completing never double-accrues', async () => {
    const s = await scenario('idem');
    const apptId = await bookAndComplete(s);
    await waitForEntry(apptId);
    // Force two more accruals directly.
    const appt = await prisma.appointment.findUniqueOrThrow({
      where: { id: apptId },
      select: { id: true, clinicId: true, status: true, service: { select: { priceCents: true, currency: true } } },
    });
    await commissionService.accrueForAppointment(appt);
    await commissionService.accrueForAppointment(appt);
    const count = await prisma.commissionEntry.count({ where: { appointmentId: apptId } });
    expect(count).toBe(1);
  });

  it('accrues nothing while free mode is on', async () => {
    await configService.update({ freeMode: true });
    try {
      const s = await scenario('free');
      const apptId = await bookAndComplete(s);
      // Reconcile is deterministic and also no-ops under free mode.
      await commissionService.reconcileClinic(s.clinicId);
      const entry = await prisma.commissionEntry.findUnique({ where: { appointmentId: apptId } });
      expect(entry).toBeNull();
    } finally {
      await configService.update({ freeMode: false });
    }
  });

  it('exposes the clinic its outstanding commission via the business summary', async () => {
    const s = await scenario('summary');
    await bookAndComplete(s);
    await commissionService.reconcileClinic(s.clinicId);
    const res = await api.get('/api/business/commissions/summary').set(bearer(s.bizToken));
    expect(res.status).toBe(200);
    expect(res.body.commissionPct).toBe(10);
    expect(res.body.outstanding).toEqual([{ currency: 'ALL', cents: 200 }]);
    expect(res.body.recentEntries.length).toBeGreaterThan(0);
    expect(res.body.recentEntries[0].serviceName).toBe('Checkup');
  });

  it('issues a statement and settles it (pending -> billed -> paid)', async () => {
    const s = await scenario('issue');
    await bookAndComplete(s);
    await commissionService.reconcileClinic(s.clinicId);

    const issued = await commissionService.issueForClinic(s.clinicId);
    expect(issued.statements.length).toBe(1);
    expect(issued.statements[0].totalCents).toBe(200);

    // Entry moved to billed + linked to the statement.
    const entry = await prisma.commissionEntry.findFirstOrThrow({ where: { clinicId: s.clinicId } });
    expect(entry.status).toBe('billed');
    expect(entry.statementId).toBe(issued.statements[0].id);

    // Still owed (issued, unpaid) until marked paid.
    let summary = await commissionService.clinicSummary(s.clinicId);
    expect(summary.outstanding).toEqual([{ currency: 'ALL', cents: 200 }]);

    await commissionService.markStatementPaid(issued.statements[0].id, 'bank transfer #42');
    summary = await commissionService.clinicSummary(s.clinicId);
    expect(summary.outstanding).toEqual([]); // nothing owed once paid
    expect(summary.lifetimePaid).toEqual([{ currency: 'ALL', cents: 200 }]);
  });
});
