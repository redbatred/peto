import { describe, it, expect } from 'vitest';
import { api, registerUser, bearer } from '@/test/helpers';

/**
 * Ownership isolation for pet-health data. A regression here would leak another
 * user's pets / medical records, so it's worth a dedicated guard.
 */
describe('pets ownership', () => {
  it("never lets one user read or modify another user's pet or its health records", async () => {
    const a = await registerUser('owner-a@test.dev');
    const b = await registerUser('owner-b@test.dev');

    const pet = (await api.post('/api/pets').set(bearer(a.token))
      .send({ name: 'Rex', species: 'dog', gender: 'male' })).body;
    expect(pet.id).toBeTruthy();

    // B's list never contains A's pet.
    const bList = await api.get('/api/pets').set(bearer(b.token));
    expect(bList.status).toBe(200);
    expect(bList.body.find((p: { id: string }) => p.id === pet.id)).toBeUndefined();

    // B cannot read / update / delete A's pet.
    expect((await api.get(`/api/pets/${pet.id}`).set(bearer(b.token))).status).toBe(404);
    expect((await api.patch(`/api/pets/${pet.id}`).set(bearer(b.token)).send({ name: 'Hijack' })).status).toBe(404);
    expect((await api.delete(`/api/pets/${pet.id}`).set(bearer(b.token))).status).toBe(404);

    // B cannot attach a vaccine to A's pet.
    const vax = await api.post('/api/vaccines').set(bearer(b.token))
      .send({ petId: pet.id, name: 'Rabies', status: 'completed' });
    expect(vax.status).toBe(404);

    // A's pet is untouched and still owned by A.
    const aGet = await api.get(`/api/pets/${pet.id}`).set(bearer(a.token));
    expect(aGet.status).toBe(200);
    expect(aGet.body.name).toBe('Rex');
  });
});
