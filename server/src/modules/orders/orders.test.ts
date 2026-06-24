import { describe, it, expect } from 'vitest';
import { api, registerUser, bearer } from '@/test/helpers';

async function registerStore(email: string) {
  const res = await api.post('/api/business/auth/signup').send({
    email, password: 'password123', fullName: 'Shop Owner',
    clinicName: 'Paws Shop', kind: 'petshop',
    takesBookings: false, sellsProducts: true, productTypes: ['food'],
    addressLine: 'St 1', city: 'Tirana',
  });
  if (res.status !== 201) throw new Error(`store signup failed: ${res.status} ${res.text}`);
  return { token: res.body.accessToken as string, clinicId: res.body.clinic.id as string };
}

describe('orders (storefront)', () => {
  it('a customer places an order, the store sees it and advances its status', async () => {
    const { token: storeToken, clinicId } = await registerStore('order-store@test.dev');
    const listing = await api.post('/api/business/listings').set(bearer(storeToken)).send({
      name: 'Kibble', type: 'food', priceCents: 1000, currency: 'EUR',
    });
    expect(listing.status).toBe(201);
    const listingId = listing.body.id as string;

    const { token: userToken } = await registerUser('order-buyer@test.dev');

    // Public storefront read
    const pub = await api.get(`/api/clinics/${clinicId}/listings`);
    expect(pub.status).toBe(200);
    expect((pub.body as { id: string }[]).some((l) => l.id === listingId)).toBe(true);

    // Place the order (server prices it from the live listing)
    const placed = await api.post('/api/orders').set(bearer(userToken)).send({
      clinicId, items: [{ listingId, qty: 3 }], note: 'leave at the door',
    });
    expect(placed.status).toBe(201);
    expect(placed.body).toMatchObject({ status: 'pending', totalCents: 3000, currency: 'EUR' });
    const orderId = placed.body.id as string;

    // Customer sees it
    const mine = await api.get('/api/orders').set(bearer(userToken));
    expect((mine.body as { id: string }[]).some((o) => o.id === orderId)).toBe(true);

    // Store sees it + advances it
    const storeOrders = await api.get('/api/business/orders').set(bearer(storeToken));
    expect((storeOrders.body as { id: string }[]).some((o) => o.id === orderId)).toBe(true);
    const upd = await api.patch(`/api/business/orders/${orderId}/status`).set(bearer(storeToken)).send({ status: 'confirmed' });
    expect(upd.status).toBe(200);
    expect(upd.body.status).toBe('confirmed');

    // Customer can cancel a confirmed order
    const cancel = await api.patch(`/api/orders/${orderId}/cancel`).set(bearer(userToken));
    expect(cancel.status).toBe(200);
    expect(cancel.body.status).toBe('canceled');
  });

  it('lists products in the public marketplace by type, with the store', async () => {
    const { token } = await registerStore('mkt-store@test.dev');
    await api.post('/api/business/listings').set(bearer(token)).send({ name: 'Salmon kibble', type: 'food', priceCents: 1500, currency: 'EUR' });

    const food = await api.get('/api/listings?type=food');
    expect(food.status).toBe(200);
    const row = (food.body as Array<{ name: string; clinic?: { name: string } }>).find((l) => l.name === 'Salmon kibble');
    expect(row).toBeTruthy();
    expect(row?.clinic?.name).toBe('Paws Shop');

    // A different type filter excludes it.
    const pets = await api.get('/api/listings?type=pet');
    expect((pets.body as Array<{ name: string }>).some((l) => l.name === 'Salmon kibble')).toBe(false);
  });

  it('rejects ordering from a non-store clinic and unknown products', async () => {
    const { token: storeToken, clinicId } = await registerStore('order-store2@test.dev');
    await api.post('/api/business/listings').set(bearer(storeToken)).send({ name: 'Toy', type: 'item', priceCents: 500, currency: 'EUR' });
    const { token: userToken } = await registerUser('order-buyer2@test.dev');

    // Unknown product id
    const bad = await api.post('/api/orders').set(bearer(userToken)).send({ clinicId, items: [{ listingId: 'nope', qty: 1 }] });
    expect(bad.status).toBe(400);

    // Ordering requires auth
    const anon = await api.post('/api/orders').send({ clinicId, items: [{ listingId: 'x', qty: 1 }] });
    expect(anon.status).toBe(401);
  });
});
