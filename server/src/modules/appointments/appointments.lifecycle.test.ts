import { describe, it, expect } from 'vitest';
import { api, registerUser, registerBusiness, bearer } from '@/test/helpers';
import { prisma } from '@/prisma/client';
import { sweepStaleAppointments } from '@/scheduler';

/** Spin up a clinic + service + a customer with a pet. */
async function scenario(emailPrefix: string) {
  const { token: bizToken, clinic } = await registerBusiness(`${emailPrefix}-biz@test.dev`);
  const svc = await api.post('/api/business/services').set(bearer(bizToken)).send({
    name: 'Checkup', category: 'consultation', durationMin: 30, priceCents: 2000, currency: 'ALL',
  });
  const { token: userToken } = await registerUser(`${emailPrefix}-user@test.dev`);
  const pet = await api.post('/api/pets').set(bearer(userToken)).send({
    name: 'Rex', species: 'dog', gender: 'male',
  });
  return { bizToken, userToken, clinicId: clinic.id, serviceId: svc.body.id as string, petId: pet.body.id as string };
}

function book(userToken: string, clinicId: string, serviceId: string, petId: string, startsAt: string) {
  return api.post('/api/appointments').set(bearer(userToken)).send({
    petId, clinicId, serviceId, type: 'vet', startsAt,
  });
}

describe('appointment lifecycle', () => {
  it('auto-confirms a customer booking when the clinic has autoConfirm on (default)', async () => {
    const s = await scenario('autoon');
    const res = await book(s.userToken, s.clinicId, s.serviceId, s.petId, '2999-01-01T10:00:00.000Z');
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('confirmed');
    expect(res.body.confirmedAt).toBeTruthy();
  });

  it('creates a pending request when the clinic requires confirmation, and the clinic can accept it', async () => {
    const s = await scenario('autooff');
    // Clinic turns off auto-confirm.
    const prof = await api.patch('/api/business/profile').set(bearer(s.bizToken)).send({ autoConfirm: false });
    expect(prof.status).toBe(200);
    expect(prof.body.autoConfirm).toBe(false);

    const res = await book(s.userToken, s.clinicId, s.serviceId, s.petId, '2999-01-01T10:00:00.000Z');
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');

    // Clinic accepts -> confirmed.
    const accept = await api.patch(`/api/business/bookings/${res.body.id}/status`)
      .set(bearer(s.bizToken)).send({ status: 'confirmed' });
    expect(accept.status).toBe(200);
    expect(accept.body.status).toBe('confirmed');
    expect(accept.body.confirmedAt).toBeTruthy();
  });

  it('records attribution when the clinic declines a pending request', async () => {
    const s = await scenario('decline');
    await api.patch('/api/business/profile').set(bearer(s.bizToken)).send({ autoConfirm: false });
    const res = await book(s.userToken, s.clinicId, s.serviceId, s.petId, '2999-01-01T10:00:00.000Z');

    const declined = await api.patch(`/api/business/bookings/${res.body.id}/status`)
      .set(bearer(s.bizToken)).send({ status: 'canceled', reason: 'declined' });
    expect(declined.status).toBe(200);
    expect(declined.body.status).toBe('canceled');
    expect(declined.body.cancelledBy).toBe('clinic');
    expect(declined.body.cancelReason).toBe('declined');
  });

  it('rejects an illegal status transition (completed -> confirmed) with 409', async () => {
    const s = await scenario('illegal');
    const res = await book(s.userToken, s.clinicId, s.serviceId, s.petId, '2999-01-01T10:00:00.000Z');
    const done = await api.patch(`/api/business/bookings/${res.body.id}/status`)
      .set(bearer(s.bizToken)).send({ status: 'completed' });
    expect(done.body.status).toBe('completed');

    const bad = await api.patch(`/api/business/bookings/${res.body.id}/status`)
      .set(bearer(s.bizToken)).send({ status: 'confirmed' });
    expect(bad.status).toBe(409);
  });

  it('lets the customer cancel their own booking with attribution', async () => {
    const s = await scenario('custcancel');
    const res = await book(s.userToken, s.clinicId, s.serviceId, s.petId, '2999-01-01T10:00:00.000Z');
    const cancel = await api.patch(`/api/appointments/${res.body.id}/cancel`)
      .set(bearer(s.userToken)).send({ reason: 'cannot make it' });
    expect(cancel.status).toBe(200);
    expect(cancel.body.status).toBe('canceled');
    expect(cancel.body.cancelledBy).toBe('customer');
  });

  it('does NOT expose a consumer route to set arbitrary statuses', async () => {
    const s = await scenario('noarb');
    const res = await book(s.userToken, s.clinicId, s.serviceId, s.petId, '2999-01-01T10:00:00.000Z');
    // The old generic PATCH /appointments/:id is gone.
    const hack = await api.patch(`/api/appointments/${res.body.id}`)
      .set(bearer(s.userToken)).send({ status: 'completed' });
    expect(hack.status).toBe(404);
  });

  it('reschedules an upcoming booking and frees the original slot', async () => {
    const s = await scenario('resched');
    const res = await book(s.userToken, s.clinicId, s.serviceId, s.petId, '2999-01-01T10:00:00.000Z');
    const moved = await api.patch(`/api/appointments/${res.body.id}/reschedule`)
      .set(bearer(s.userToken)).send({ startsAt: '2999-01-01T14:00:00.000Z' });
    expect(moved.status).toBe(200);
    expect(new Date(moved.body.startsAt).toISOString()).toBe('2999-01-01T14:00:00.000Z');

    // The original 10:00 slot is now free; booking it again succeeds.
    const rebook = await book(s.userToken, s.clinicId, s.serviceId, s.petId, '2999-01-01T10:00:00.000Z');
    expect(rebook.status).toBe(201);
  });

  it('frees the slot once a booking is cancelled', async () => {
    const s = await scenario('freeslot');
    const res = await book(s.userToken, s.clinicId, s.serviceId, s.petId, '2999-01-01T10:00:00.000Z');

    let avail = await api.get(`/api/clinics/${s.clinicId}/availability?date=2999-01-01`).set(bearer(s.userToken));
    expect(avail.body.busy).toHaveLength(1);

    await api.patch(`/api/appointments/${res.body.id}/cancel`).set(bearer(s.userToken)).send({});

    avail = await api.get(`/api/clinics/${s.clinicId}/availability?date=2999-01-01`).set(bearer(s.userToken));
    expect(avail.body.busy).toHaveLength(0);
  });

  it('sweep moves past confirmed -> awaiting_outcome and stale pending -> expired', async () => {
    const s = await scenario('sweep');
    // A confirmed booking, then a pending one (autoConfirm off for the second).
    const confirmed = await book(s.userToken, s.clinicId, s.serviceId, s.petId, '2999-01-01T10:00:00.000Z');
    await api.patch('/api/business/profile').set(bearer(s.bizToken)).send({ autoConfirm: false });

    const pet2 = await api.post('/api/pets').set(bearer(s.userToken)).send({ name: 'Mia', species: 'cat', gender: 'female' });
    const pending = await book(s.userToken, s.clinicId, s.serviceId, pet2.body.id, '2999-01-02T10:00:00.000Z');
    expect(pending.body.status).toBe('pending');

    // Drag both into the past directly (assertFutureBooking blocks booking in the past).
    const past = new Date('2000-01-01T10:00:00.000Z');
    await prisma.appointment.update({ where: { id: confirmed.body.id }, data: { startsAt: past, endsAt: new Date(past.getTime() + 30 * 60_000) } });
    await prisma.appointment.update({ where: { id: pending.body.id }, data: { startsAt: past, endsAt: new Date(past.getTime() + 30 * 60_000) } });

    const result = await sweepStaleAppointments(new Date('2001-01-01T00:00:00.000Z'));
    expect(result.awaitingOutcome).toBe(1);
    expect(result.expired).toBe(1);

    const a = await prisma.appointment.findUnique({ where: { id: confirmed.body.id } });
    const b = await prisma.appointment.findUnique({ where: { id: pending.body.id } });
    expect(a?.status).toBe('awaiting_outcome');
    expect(b?.status).toBe('expired');
  });

  it('builds a timeline of events the clinic can read', async () => {
    const s = await scenario('timeline');
    const res = await book(s.userToken, s.clinicId, s.serviceId, s.petId, '2999-01-01T10:00:00.000Z');
    await api.patch(`/api/business/bookings/${res.body.id}/status`).set(bearer(s.bizToken)).send({ status: 'completed' });

    const events = await api.get(`/api/business/bookings/${res.body.id}/events`).set(bearer(s.bizToken));
    expect(events.status).toBe(200);
    const types = (events.body as { type: string }[]).map((e) => e.type);
    expect(types).toContain('created');
    expect(types).toContain('completed');
  });
});
