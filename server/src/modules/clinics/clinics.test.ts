import { describe, it, expect } from 'vitest';
import { api, registerUser, registerBusiness, bearer } from '@/test/helpers';

describe('clinics favorites', () => {
  it('saves, lists, flags, and unsaves a clinic', async () => {
    const { token } = await registerUser('fav-user@test.dev');
    const { clinic } = await registerBusiness('fav-biz@test.dev');

    // Save it.
    const add = await api.post(`/api/clinics/${clinic.id}/favorite`).set(bearer(token));
    expect(add.status).toBe(201);

    // It appears in the favorites list...
    const favs = await api.get('/api/clinics/favorites').set(bearer(token));
    expect(favs.status).toBe(200);
    expect(favs.body.find((c: { id: string }) => c.id === clinic.id)?.isFavorite).toBe(true);

    // ...and the list + detail report isFavorite for this user.
    const list = await api.get('/api/clinics').set(bearer(token));
    expect(list.body.find((c: { id: string }) => c.id === clinic.id)?.isFavorite).toBe(true);
    const detail = await api.get(`/api/clinics/${clinic.id}`).set(bearer(token));
    expect(detail.body.isFavorite).toBe(true);

    // A different user does not see it as favorited.
    const other = await registerUser('fav-other@test.dev');
    const otherList = await api.get('/api/clinics').set(bearer(other.token));
    expect(otherList.body.find((c: { id: string }) => c.id === clinic.id)?.isFavorite).toBe(false);

    // Unsave.
    const del = await api.delete(`/api/clinics/${clinic.id}/favorite`).set(bearer(token));
    expect(del.status).toBe(204);
    const after = await api.get('/api/clinics/favorites').set(bearer(token));
    expect(after.body).toHaveLength(0);
  });
});
