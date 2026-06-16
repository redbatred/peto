import { describe, it, expect } from 'vitest';
import { api, registerUser, registerBusiness, bearer } from '@/test/helpers';

describe('appointments timeline', () => {
  it('returns an owner-only status-history timeline for their appointment', async () => {
    const { token: bizToken, clinic } = await registerBusiness('timeline-biz@test.dev');
    const svc = await api.post('/api/business/services').set(bearer(bizToken)).send({
      name: 'Checkup', category: 'consultation', durationMin: 30, priceCents: 2000, currency: 'ALL',
    });
    const serviceId = svc.body.id as string;

    const { token } = await registerUser('timeline-user@test.dev');
    const pet = await api.post('/api/pets').set(bearer(token)).send({ name: 'Rex', species: 'dog', gender: 'male' });
    const appt = await api.post('/api/appointments').set(bearer(token)).send({
      petId: pet.body.id, clinicId: clinic.id, serviceId, type: 'vet', startsAt: '2999-01-01T10:00:00.000Z',
    });
    expect(appt.status).toBe(201);

    // The owner sees the timeline, which includes the 'created' event.
    const events = await api.get(`/api/appointments/${appt.body.id}/events`).set(bearer(token));
    expect(events.status).toBe(200);
    expect(events.body.some((e: { type: string }) => e.type === 'created')).toBe(true);

    // A different user cannot read it.
    const { token: other } = await registerUser('timeline-other@test.dev');
    expect((await api.get(`/api/appointments/${appt.body.id}/events`).set(bearer(other))).status).toBe(404);
  });
});
