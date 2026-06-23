import { describe, it, expect } from 'vitest';
import { api, registerUser, registerBusiness, bearer } from '@/test/helpers';

/** Book an appointment and return its id (autoConfirm is on by default). */
async function bookScenario(prefix: string, currency = 'EUR', priceCents = 5000) {
  const { token: bizToken, clinic } = await registerBusiness(`${prefix}-biz@test.dev`);
  const svc = await api.post('/api/business/services').set(bearer(bizToken)).send({
    name: 'Checkup', category: 'consultation', durationMin: 30, priceCents, currency,
  });
  const { token: userToken } = await registerUser(`${prefix}-user@test.dev`);
  const pet = await api.post('/api/pets').set(bearer(userToken)).send({ name: 'Rex', species: 'dog', gender: 'male' });
  const appt = await api.post('/api/appointments').set(bearer(userToken)).send({
    petId: pet.body.id, clinicId: clinic.id, serviceId: svc.body.id, type: 'vet', startsAt: '2999-01-01T10:00:00.000Z',
  });
  return { userToken, appointmentId: appt.body.id as string };
}

describe('payments (gated)', () => {
  it('reports in-app payments disabled when Mangopay is not configured', async () => {
    const { userToken } = await bookScenario('paycfg');
    const res = await api.get('/api/payments/config').set(bearer(userToken));
    expect(res.status).toBe(200);
    expect(res.body.enabled).toBe(false);
  });

  it('marks a booking not payable in-app (with a reason) when unconfigured', async () => {
    const { userToken, appointmentId } = await bookScenario('payinfo');
    const res = await api.get(`/api/payments/bookings/${appointmentId}`).set(bearer(userToken));
    expect(res.status).toBe(200);
    expect(res.body.payable).toBe(false);
    expect(res.body.reason).toBe('not_configured');
  });

  it('fails card registration closed (503) when in-app payments are unavailable', async () => {
    const { userToken, appointmentId } = await bookScenario('paycheckout');
    const res = await api.post(`/api/payments/bookings/${appointmentId}/card-registration`).set(bearer(userToken));
    expect(res.status).toBe(503);
  });

  it('does not leak another user\'s booking', async () => {
    const { appointmentId } = await bookScenario('payleak');
    const { token: otherToken } = await registerUser('payleak-other@test.dev');
    const res = await api.get(`/api/payments/bookings/${appointmentId}`).set(bearer(otherToken));
    expect(res.status).toBe(404);
  });

  it('ignores an unknown Mangopay webhook without erroring', async () => {
    const res = await api.get('/api/webhooks/mangopay').query({ EventType: 'PREAUTHORIZATION_CREATED', RessourceId: 'nope' });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
