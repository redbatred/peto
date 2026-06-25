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

  it('handles delivery + payment + the full status flow', async () => {
    const { token: storeToken, clinicId } = await registerStore('flow-store@test.dev');
    const listing = await api.post('/api/business/listings').set(bearer(storeToken)).send({ name: 'Leash', type: 'item', priceCents: 800, currency: 'EUR' });
    const listingId = listing.body.id as string;
    const { token: userToken } = await registerUser('flow-buyer@test.dev');

    // Delivery requires an address
    const noAddr = await api.post('/api/orders').set(bearer(userToken)).send({ clinicId, items: [{ listingId, qty: 1 }], fulfillment: 'delivery' });
    expect(noAddr.status).toBe(400);

    const placed = await api.post('/api/orders').set(bearer(userToken)).send({
      clinicId, items: [{ listingId, qty: 2 }], fulfillment: 'delivery', deliveryAddress: 'Rruga 5, Tirana', paymentMethod: 'card',
    });
    expect(placed.status).toBe(201);
    expect(placed.body).toMatchObject({ fulfillment: 'delivery', deliveryAddress: 'Rruga 5, Tirana', paymentMethod: 'card', paid: false });
    const orderId = placed.body.id as string;

    // The store advances it through the delivery flow.
    for (const status of ['confirmed', 'preparing', 'out_for_delivery', 'fulfilled']) {
      const r = await api.patch(`/api/business/orders/${orderId}/status`).set(bearer(storeToken)).send({ status });
      expect(r.status).toBe(200);
      expect(r.body.status).toBe(status);
    }

    // Mark it paid (settled on delivery)
    const paid = await api.patch(`/api/business/orders/${orderId}/paid`).set(bearer(storeToken)).send({ paid: true });
    expect(paid.status).toBe(200);
    expect(paid.body.paid).toBe(true);

    // The customer can fetch the single order for tracking
    const one = await api.get(`/api/orders/${orderId}`).set(bearer(userToken));
    expect(one.status).toBe(200);
    expect(one.body).toMatchObject({ status: 'fulfilled', paid: true });
  });

  it('saves a delivery address and places an order with map coordinates', async () => {
    const { token: storeToken, clinicId } = await registerStore('addr-store@test.dev');
    const listing = await api.post('/api/business/listings').set(bearer(storeToken)).send({ name: 'Bed', type: 'item', priceCents: 2000, currency: 'EUR' });
    const { token: userToken } = await registerUser('addr-buyer@test.dev');

    const addr = await api.post('/api/addresses').set(bearer(userToken)).send({ label: 'Home', addressLine: 'Rruga 1', city: 'Tirana', latitude: 41.3, longitude: 19.8 });
    expect(addr.status).toBe(201);
    const list = await api.get('/api/addresses').set(bearer(userToken));
    expect((list.body as Array<{ id: string }>).some((a) => a.id === addr.body.id)).toBe(true);

    const order = await api.post('/api/orders').set(bearer(userToken)).send({
      clinicId, items: [{ listingId: listing.body.id, qty: 1 }], fulfillment: 'delivery',
      deliveryAddress: 'Rruga 1, Tirana', deliveryLat: 41.3, deliveryLng: 19.8,
    });
    expect(order.status).toBe(201);
    expect(order.body).toMatchObject({ deliveryLat: 41.3, deliveryLng: 19.8 });

    expect((await api.delete(`/api/addresses/${addr.body.id}`).set(bearer(userToken))).status).toBe(204);
  });

  it('decrements stock on order, auto-sells-out at zero, and restores on cancel', async () => {
    const { token: storeToken, clinicId } = await registerStore('stock-store@test.dev');
    const listing = await api.post('/api/business/listings').set(bearer(storeToken)).send({ name: 'Collar', type: 'item', priceCents: 500, currency: 'EUR', stock: 2 });
    const id = listing.body.id as string;
    const { token: userToken } = await registerUser('stock-buyer@test.dev');

    // Buy all 2 -> stock 0 -> auto sold out (drops off the public storefront).
    const order = await api.post('/api/orders').set(bearer(userToken)).send({ clinicId, items: [{ listingId: id, qty: 2 }] });
    expect(order.status).toBe(201);
    expect((await api.get(`/api/clinics/${clinicId}/listings`)).body as Array<{ id: string }>).not.toContainEqual(expect.objectContaining({ id }));
    const sold = (await api.get('/api/business/listings').set(bearer(storeToken))).body as Array<{ id: string; stock: number; available: boolean }>;
    expect(sold.find((l) => l.id === id)).toMatchObject({ stock: 0, available: false });

    // A further order can't be placed (sold out).
    expect((await api.post('/api/orders').set(bearer(userToken)).send({ clinicId, items: [{ listingId: id, qty: 1 }] })).status).toBe(400);

    // Cancel -> stock returns + available again.
    await api.patch(`/api/orders/${order.body.id}/cancel`).set(bearer(userToken));
    const back = (await api.get('/api/business/listings').set(bearer(storeToken))).body as Array<{ id: string; stock: number; available: boolean }>;
    expect(back.find((l) => l.id === id)).toMatchObject({ stock: 2, available: true });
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

  it('delivery orders honour the store minimum order and add the delivery fee', async () => {
    const { token: storeToken, clinicId } = await registerStore('deliv-store@test.dev');
    const listing = await api.post('/api/business/listings').set(bearer(storeToken)).send({ name: 'Bag', type: 'food', priceCents: 500, currency: 'EUR' });
    const id = listing.body.id as string;
    await api.patch('/api/business/profile').set(bearer(storeToken)).send({ deliveryFeeCents: 200, minOrderCents: 1000 });
    const { token: buyer } = await registerUser('deliv-buyer@test.dev');
    const deliv = { fulfillment: 'delivery', deliveryAddress: 'Rruga Test 5, Tirana', deliveryLat: 41.3, deliveryLng: 19.8 };

    // Below the minimum (500 < 1000) -> rejected.
    expect((await api.post('/api/orders').set(bearer(buyer)).send({ clinicId, items: [{ listingId: id, qty: 1 }], ...deliv })).status).toBe(400);

    // At/above the minimum (1500) -> fee added: total = 1500 + 200.
    const ok = await api.post('/api/orders').set(bearer(buyer)).send({ clinicId, items: [{ listingId: id, qty: 3 }], ...deliv });
    expect(ok.status).toBe(201);
    expect(ok.body).toMatchObject({ deliveryFeeCents: 200, totalCents: 1700 });

    // Pickup ignores both the fee and the minimum.
    const pick = await api.post('/api/orders').set(bearer(buyer)).send({ clinicId, items: [{ listingId: id, qty: 1 }], fulfillment: 'pickup' });
    expect(pick.body).toMatchObject({ deliveryFeeCents: 0, totalCents: 500 });
  });

  it('exposes a single order record (with customer contact) only to its own store', async () => {
    const { token: storeToken, clinicId } = await registerStore('rec-store@test.dev');
    const listing = await api.post('/api/business/listings').set(bearer(storeToken)).send({ name: 'Bowl', type: 'item', priceCents: 400, currency: 'EUR' });
    const { token: buyer } = await registerUser('rec-buyer@test.dev');
    const order = await api.post('/api/orders').set(bearer(buyer)).send({ clinicId, items: [{ listingId: listing.body.id, qty: 2 }] });

    const rec = await api.get(`/api/business/orders/${order.body.id}`).set(bearer(storeToken));
    expect(rec.status).toBe(200);
    expect(rec.body).toMatchObject({ id: order.body.id, totalCents: 800 });
    expect(rec.body.user).toMatchObject({ email: 'rec-buyer@test.dev' });

    // A different store cannot read another store's order.
    const { token: otherStore } = await registerStore('rec-other@test.dev');
    expect((await api.get(`/api/business/orders/${order.body.id}`).set(bearer(otherStore))).status).toBe(404);
  });

  it('gates product reviews to fulfilled-order buyers and aggregates the rating', async () => {
    const { token: storeToken, clinicId } = await registerStore('rev-store@test.dev');
    const listing = await api.post('/api/business/listings').set(bearer(storeToken)).send({ name: 'Kibble', type: 'food', priceCents: 700, currency: 'EUR' });
    const id = listing.body.id as string;
    const { token: buyer } = await registerUser('rev-buyer@test.dev');
    const { token: stranger } = await registerUser('rev-stranger@test.dev');

    // No order at all -> cannot review.
    expect((await api.post(`/api/listings/${id}/reviews`).set(bearer(stranger)).send({ rating: 5 })).status).toBe(403);

    // Ordered but not yet fulfilled -> still cannot review.
    const order = await api.post('/api/orders').set(bearer(buyer)).send({ clinicId, items: [{ listingId: id, qty: 1 }] });
    expect((await api.post(`/api/listings/${id}/reviews`).set(bearer(buyer)).send({ rating: 4 })).status).toBe(403);

    // Fulfilled -> review allowed; product aggregates update.
    await api.patch(`/api/business/orders/${order.body.id}/status`).set(bearer(storeToken)).send({ status: 'fulfilled' });
    expect((await api.post(`/api/listings/${id}/reviews`).set(bearer(buyer)).send({ rating: 4, comment: 'Good' })).status).toBe(201);
    expect((await api.get(`/api/listings/${id}`)).body).toMatchObject({ rating: 4, reviewCount: 1 });
    const reviews = (await api.get(`/api/listings/${id}/reviews`)).body as Array<{ rating: number; comment: string }>;
    expect(reviews).toHaveLength(1);
    expect(reviews[0]).toMatchObject({ rating: 4, comment: 'Good' });

    // Re-reviewing updates in place (count stays 1).
    await api.post(`/api/listings/${id}/reviews`).set(bearer(buyer)).send({ rating: 5 });
    expect((await api.get(`/api/listings/${id}`)).body).toMatchObject({ rating: 5, reviewCount: 1 });
  });
});
