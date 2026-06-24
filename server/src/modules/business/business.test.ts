import { describe, it, expect } from 'vitest';
import { api, registerUser, registerBusiness, bearer } from '@/test/helpers';

describe('business', () => {
  it('signs up a business and returns clinic + tokens', async () => {
    const { token, clinic } = await registerBusiness('signup@test.dev');
    expect(token).toBeTruthy();
    expect(clinic.id).toBeTruthy();
  });

  it('account parity: notification prefs, email verification, change password', async () => {
    const email = 'parity-biz@test.dev';
    const { token } = await registerBusiness(email);

    // Notification prefs round-trip.
    const prefs = await api.patch('/api/business/me/notifications').set(bearer(token)).send({ notifyMessages: false });
    expect(prefs.status).toBe(200);
    expect(prefs.body).toMatchObject({ notifyMessages: false, notifyBookings: true });

    // Email verification: request -> wrong code -> correct code.
    const reqV = await api.post('/api/business/auth/verify-email/request').set(bearer(token));
    expect(reqV.status).toBe(200);
    const code = reqV.body.devCode as string;
    expect(code).toMatch(/^\d{6}$/);
    expect((await api.post('/api/business/auth/verify-email/confirm').set(bearer(token)).send({ code: '000000' })).status).toBe(400);
    expect((await api.post('/api/business/auth/verify-email/confirm').set(bearer(token)).send({ code })).status).toBe(200);

    // Change password: fresh tokens, old revoked, new works, login with new pw.
    const pw = await api.patch('/api/business/me/password').set(bearer(token))
      .send({ currentPassword: 'password123', newPassword: 'newpassword123' });
    expect(pw.status).toBe(200);
    expect(pw.body.accessToken).toBeTruthy();
    expect((await api.get('/api/business/profile').set(bearer(token))).status).toBe(401);
    expect((await api.get('/api/business/profile').set(bearer(pw.body.accessToken))).status).toBe(200);

    const login = await api.post('/api/business/auth/login').send({ email, password: 'newpassword123' });
    expect(login.status).toBe(200);
    expect(login.body.businessUser).toMatchObject({ emailVerified: true, notifyMessages: false });
  });

  it('refresh returns the full auth payload (user + clinic + tokens)', async () => {
    const signup = await api.post('/api/business/auth/signup').send({
      email: 'refresh-biz@test.dev', password: 'password123', fullName: 'Owner',
      clinicName: 'Refresh Clinic', kind: 'both', addressLine: 'St 2', city: 'Tirana', phone: '+355690000001',
    });
    const refreshToken = signup.body.refreshToken;
    const res = await api.post('/api/business/auth/refresh').send({ refreshToken });
    expect(res.status).toBe(200);
    expect(res.body.businessUser).toBeTruthy();
    expect(res.body.clinic).toBeTruthy();
    expect(res.body.accessToken).toBeTruthy();
  });

  it('manages services and creates a booking for a customer', async () => {
    const { token: bizToken, clinic } = await registerBusiness('booking-biz@test.dev');

    // Create a service.
    const svc = await api.post('/api/business/services').set(bearer(bizToken)).send({
      name: 'Checkup', category: 'consultation', durationMin: 30, priceCents: 2000, currency: 'ALL',
    });
    expect(svc.status).toBe(201);
    const serviceId = svc.body.id as string;

    // A customer with a pet to book for.
    const { token: userToken } = await registerUser('petowner@test.dev');
    const pet = await api.post('/api/pets').set(bearer(userToken)).send({
      name: 'Rex', species: 'dog', gender: 'male',
    });
    expect(pet.status).toBe(201);

    // Business creates the booking.
    const booking = await api.post('/api/business/bookings').set(bearer(bizToken)).send({
      petId: pet.body.id, serviceId, type: 'vet', startsAt: '2999-01-01T10:00:00.000Z',
    });
    expect(booking.status).toBe(201);
    expect(booking.body).toMatchObject({ status: 'confirmed', serviceId });
    expect(booking.body.pet.name).toBe('Rex');

    // It shows up in the clinic's bookings list.
    const list = await api.get('/api/business/bookings').set(bearer(bizToken));
    expect(list.body).toHaveLength(1);
    expect(list.body[0].id).toBe(booking.body.id);

    // Double-booking the same pet for an overlapping slot is rejected (409).
    const clash = await api.post('/api/business/bookings').set(bearer(bizToken)).send({
      petId: pet.body.id, serviceId, type: 'vet', startsAt: '2999-01-01T10:15:00.000Z',
    });
    expect(clash.status).toBe(409);

    // A past booking is rejected (400).
    const past = await api.post('/api/business/bookings').set(bearer(bizToken)).send({
      petId: pet.body.id, serviceId, type: 'vet', startsAt: '2000-01-01T10:00:00.000Z',
    });
    expect(past.status).toBe(400);
  });

  it('exposes clinic availability (busy intervals) for a day', async () => {
    const { token: bizToken, clinic } = await registerBusiness('avail-biz@test.dev');
    const svc = await api.post('/api/business/services').set(bearer(bizToken)).send({
      name: 'Checkup', category: 'consultation', durationMin: 30, priceCents: 2000, currency: 'ALL',
    });
    const { token: userToken } = await registerUser('avail-user@test.dev');
    const pet = await api.post('/api/pets').set(bearer(userToken)).send({
      name: 'Rex', species: 'dog', gender: 'male',
    });

    await api.post('/api/business/bookings').set(bearer(bizToken)).send({
      petId: pet.body.id, serviceId: svc.body.id, type: 'vet', startsAt: '2999-01-01T10:00:00.000Z',
    });

    // The booked day reports the busy interval.
    const busyDay = await api
      .get(`/api/clinics/${clinic.id}/availability?date=2999-01-01`)
      .set(bearer(userToken));
    expect(busyDay.status).toBe(200);
    expect(busyDay.body.busy).toHaveLength(1);
    expect(new Date(busyDay.body.busy[0].startsAt).toISOString()).toBe('2999-01-01T10:00:00.000Z');

    // A different day is free.
    const freeDay = await api
      .get(`/api/clinics/${clinic.id}/availability?date=2999-01-02`)
      .set(bearer(userToken));
    expect(freeDay.status).toBe(200);
    expect(freeDay.body.busy).toHaveLength(0);

    // Availability requires auth.
    const noAuth = await api.get(`/api/clinics/${clinic.id}/availability?date=2999-01-01`);
    expect(noAuth.status).toBe(401);
  });

  it("rejects a booking with a service from another clinic", async () => {
    const { token: bizA } = await registerBusiness('clinicA@test.dev');
    const svcA = await api.post('/api/business/services').set(bearer(bizA)).send({
      name: 'Service A', category: 'consultation', durationMin: 30, priceCents: 1000, currency: 'ALL',
    });
    expect(svcA.status).toBe(201);
    const { token: bizB } = await registerBusiness('clinicB@test.dev');
    const { token: userToken } = await registerUser('p2@test.dev');
    const pet = await api.post('/api/pets').set(bearer(userToken)).send({ name: 'Mia', species: 'cat', gender: 'female' });

    // Clinic B tries to book using Clinic A's service.
    const res = await api.post('/api/business/bookings').set(bearer(bizB)).send({
      petId: pet.body.id, serviceId: svcA.body.id, type: 'vet', startsAt: '2999-01-01T10:00:00.000Z',
    });
    expect(res.status).toBe(404);
  });

  it('blocks business endpoints without a business token', async () => {
    const res = await api.get('/api/business/bookings');
    expect(res.status).toBe(401);
  });

  it('exposes only APPROXIMATE clinic coords on the public list, never exact ones', async () => {
    const { token: bizToken, clinic } = await registerBusiness('geo-biz@test.dev');
    const lat = 41.327953;
    const lng = 19.819321;
    const upd = await api.patch('/api/business/profile').set(bearer(bizToken)).send({ latitude: lat, longitude: lng });
    expect(upd.status).toBe(200);

    const list = await api.get('/api/clinics');
    const row = (list.body as Array<Record<string, unknown>>).find((c) => c.id === clinic.id)!;
    expect(row.hasLocation).toBe(true);
    expect(row.approxLat).toBe(Math.round(lat * 1000) / 1000); // 41.328
    expect(row.approxLng).toBe(Math.round(lng * 1000) / 1000); // 19.819
    // The exact coordinates must never leave the server (anti-disintermediation).
    expect(row.latitude).toBeUndefined();
    expect(row.longitude).toBeUndefined();
  });

  it('gates exact coords + contacts on the clinic detail endpoint until the user has a booking', async () => {
    const { token: bizToken, clinic } = await registerBusiness('detail-biz@test.dev');
    const lat = 41.327953;
    const lng = 19.819321;
    await api
      .patch('/api/business/profile')
      .set(bearer(bizToken))
      .send({ latitude: lat, longitude: lng, phone: '+355690000000', websiteUrl: 'https://vet.example' });

    // Anonymous: only approximate coords + boolean flags, never the exact values.
    const anon = await api.get(`/api/clinics/${clinic.id}`);
    expect(anon.status).toBe(200);
    expect(anon.body.latitude).toBeUndefined();
    expect(anon.body.longitude).toBeUndefined();
    expect(anon.body.phone).toBeNull();
    expect(anon.body.websiteUrl).toBeNull();
    expect(anon.body.hasLocation).toBe(true);
    expect(anon.body.hasPhone).toBe(true);
    expect(anon.body.hasWebsite).toBe(true);
    expect(anon.body.approxLat).toBe(Math.round(lat * 1000) / 1000);
    expect(anon.body.approxLng).toBe(Math.round(lng * 1000) / 1000);

    // Signed-in but WITHOUT a booking here: still gated.
    const { token: userToken } = await registerUser('detail-user@test.dev');
    const noBooking = await api.get(`/api/clinics/${clinic.id}`).set(bearer(userToken));
    expect(noBooking.body.latitude).toBeUndefined();
    expect(noBooking.body.phone).toBeNull();

    // Once the user has a (non-canceled) booking, exact coords + contacts unlock.
    const pet = await api.post('/api/pets').set(bearer(userToken)).send({ name: 'Rex', species: 'dog', gender: 'male' });
    const svc = await api.post('/api/business/services').set(bearer(bizToken)).send({
      name: 'Checkup', category: 'consultation', durationMin: 30, priceCents: 2000, currency: 'ALL',
    });
    await api.post('/api/business/bookings').set(bearer(bizToken)).send({
      petId: pet.body.id, serviceId: svc.body.id, type: 'vet', startsAt: '2999-01-01T10:00:00.000Z',
    });
    const booked = await api.get(`/api/clinics/${clinic.id}`).set(bearer(userToken));
    expect(booked.body.latitude).toBe(lat);
    expect(booked.body.longitude).toBe(lng);
    expect(booked.body.phone).toBe('+355690000000');
    expect(booked.body.websiteUrl).toBe('https://vet.example');
  });

  it('lets a customer review only after a completed appointment (and allows editing)', async () => {
    const { token: bizToken, clinic } = await registerBusiness('rev-biz@test.dev');
    const svc = await api.post('/api/business/services').set(bearer(bizToken)).send({
      name: 'Checkup', category: 'consultation', durationMin: 30, priceCents: 2000, currency: 'ALL',
    });
    const { token: userToken } = await registerUser('rev-user@test.dev');
    const pet = await api.post('/api/pets').set(bearer(userToken)).send({ name: 'Rex', species: 'dog', gender: 'male' });

    // No completed appointment yet -> review is rejected.
    const early = await api.post(`/api/clinics/${clinic.id}/reviews`).set(bearer(userToken)).send({ rating: 5 });
    expect(early.status).toBe(403);

    // Book + complete the appointment.
    const booking = await api.post('/api/business/bookings').set(bearer(bizToken)).send({
      petId: pet.body.id, serviceId: svc.body.id, type: 'vet', startsAt: '2999-01-01T10:00:00.000Z',
    });
    await api.patch(`/api/business/bookings/${booking.body.id}/status`).set(bearer(bizToken)).send({ status: 'completed' });

    // Now the review is allowed.
    const ok = await api.post(`/api/clinics/${clinic.id}/reviews`).set(bearer(userToken)).send({ rating: 5, comment: 'Great' });
    expect(ok.status).toBe(201);
    expect(ok.body.rating).toBe(5);

    // Editing (upsert) the same review still works and doesn't add a second one.
    const edit = await api.post(`/api/clinics/${clinic.id}/reviews`).set(bearer(userToken)).send({ rating: 4, comment: 'Good' });
    expect(edit.status).toBe(201);
    expect(edit.body.rating).toBe(4);
    const list = await api.get(`/api/clinics/${clinic.id}/reviews`);
    expect(list.body).toHaveLength(1);
  });

  describe('forgot/reset password', () => {
    it('issues a single-use code that resets the business password', async () => {
      await registerBusiness('biz-reset@test.dev');

      const forgot = await api.post('/api/business/auth/forgot-password').send({ email: 'biz-reset@test.dev' });
      expect(forgot.status).toBe(200);
      const code = forgot.body.devCode as string;
      expect(code).toMatch(/^\d{6}$/);

      const reset = await api.post('/api/business/auth/reset-password').send({
        email: 'biz-reset@test.dev', code, password: 'brandnew123',
      });
      expect(reset.status).toBe(200);

      // old password no longer works, new one does
      const oldLogin = await api.post('/api/business/auth/login').send({ email: 'biz-reset@test.dev', password: 'password123' });
      expect(oldLogin.status).toBe(401);
      const newLogin = await api.post('/api/business/auth/login').send({ email: 'biz-reset@test.dev', password: 'brandnew123' });
      expect(newLogin.status).toBe(200);

      // the code is single-use
      const reuse = await api.post('/api/business/auth/reset-password').send({
        email: 'biz-reset@test.dev', code, password: 'another123',
      });
      expect(reuse.status).toBe(400);
    });

    it('does not reveal whether a business email exists', async () => {
      const res = await api.post('/api/business/auth/forgot-password').send({ email: 'ghost-biz@test.dev' });
      expect(res.status).toBe(200);
      expect(res.body.devCode).toBeUndefined();
    });
  });

  it('deletes the clinic and all its bookings/services (required by app stores)', async () => {
    const { token: bizToken, clinic } = await registerBusiness('del-biz@test.dev');
    const svc = await api.post('/api/business/services').set(bearer(bizToken)).send({
      name: 'Checkup', category: 'consultation', durationMin: 30, priceCents: 2000, currency: 'ALL',
    });
    const { token: userToken } = await registerUser('delpet@test.dev');
    const pet = await api.post('/api/pets').set(bearer(userToken)).send({ name: 'Rex', species: 'dog', gender: 'male' });
    // a booking exists (Appointment→Clinic is RESTRICT, so deletion must clear it first)
    await api.post('/api/business/bookings').set(bearer(bizToken)).send({
      petId: pet.body.id, serviceId: svc.body.id, type: 'vet', startsAt: '2999-01-01T10:00:00.000Z',
    });

    const del = await api.delete('/api/business/account').set(bearer(bizToken));
    expect(del.status).toBe(204);

    // the business login no longer works
    const login = await api.post('/api/business/auth/login').send({ email: 'del-biz@test.dev', password: 'password123' });
    expect(login.status).toBe(401);
    // the clinic is gone from public listings
    const clinics = await api.get('/api/clinics');
    expect((clinics.body as { id: string }[]).some((c) => c.id === clinic.id)).toBe(false);
  });

  it('manages shop listings (create / update / delete) scoped to the clinic', async () => {
    const { token } = await registerBusiness('shop-biz@test.dev');

    const created = await api.post('/api/business/listings').set(bearer(token)).send({
      name: 'Premium kibble', type: 'food', category: 'Dog food',
      priceCents: 1999, currency: 'EUR', description: 'Grain-free, 2kg',
      attributes: [{ label: 'Brand', value: 'Royal Canin' }, { label: 'Weight', value: '2kg' }],
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ name: 'Premium kibble', type: 'food', available: true });
    const id = created.body.id as string;

    const list = await api.get('/api/business/listings').set(bearer(token));
    expect(list.status).toBe(200);
    expect((list.body as { id: string }[]).some((l) => l.id === id)).toBe(true);

    const upd = await api.patch(`/api/business/listings/${id}`).set(bearer(token)).send({ available: false, stock: 0 });
    expect(upd.status).toBe(200);
    expect(upd.body).toMatchObject({ available: false, stock: 0 });

    // another business cannot touch it
    const { token: other } = await registerBusiness('shop-other@test.dev');
    expect((await api.patch(`/api/business/listings/${id}`).set(bearer(other)).send({ name: 'x' })).status).toBe(404);
    expect((await api.delete(`/api/business/listings/${id}`).set(bearer(other))).status).toBe(404);

    expect((await api.delete(`/api/business/listings/${id}`).set(bearer(token))).status).toBe(204);
    expect((await api.get('/api/business/listings').set(bearer(token))).body).toEqual([]);
  });

  it('rejects an invalid listing (bad type / negative price)', async () => {
    const { token } = await registerBusiness('shop-bad@test.dev');
    expect((await api.post('/api/business/listings').set(bearer(token)).send({ name: 'X', type: 'spaceship', priceCents: 100 })).status).toBe(400);
    expect((await api.post('/api/business/listings').set(bearer(token)).send({ name: 'X', type: 'item', priceCents: -5 })).status).toBe(400);
  });

  it('signs up a STORE business (no bookings, sells products) and exposes its mode + orders', async () => {
    const res = await api.post('/api/business/auth/signup').send({
      email: 'store-biz@test.dev', password: 'password123', fullName: 'Shop Owner',
      clinicName: 'Paws Pet Shop', kind: 'petshop',
      takesBookings: false, sellsProducts: true, productTypes: ['food', 'item'],
      addressLine: 'St 9', city: 'Tirana',
    });
    expect(res.status).toBe(201);
    const token = res.body.accessToken as string;
    expect(res.body.clinic).toMatchObject({ takesBookings: false, sellsProducts: true });

    const profile = await api.get('/api/business/profile').set(bearer(token));
    expect(profile.body).toMatchObject({ takesBookings: false, sellsProducts: true });
    expect(profile.body.productTypes).toEqual(['food', 'item']);

    // Orders endpoint exists and starts empty (consumer storefront lands next).
    const orders = await api.get('/api/business/orders').set(bearer(token));
    expect(orders.status).toBe(200);
    expect(orders.body).toEqual([]);
  });

  it('defaults a business with no mode flags to a service business', async () => {
    const { token } = await registerBusiness('legacy-biz@test.dev');
    const profile = await api.get('/api/business/profile').set(bearer(token));
    expect(profile.body).toMatchObject({ takesBookings: true, sellsProducts: false });
  });

  it('adds order customers to the list: new on first completion, returning (active) on the second', async () => {
    const { token: bizToken, clinic } = await registerBusiness('cust-store@test.dev');
    const listing = await api.post('/api/business/listings').set(bearer(bizToken)).send({ name: 'Treats', type: 'food', priceCents: 300, currency: 'EUR' });
    const { token: userToken } = await registerUser('cust-buyer@test.dev');
    const find = (body: unknown) => (body as Array<{ email: string; status: string; totalOrders?: number }>).find((c) => c.email === 'cust-buyer@test.dev');

    // First order, fulfilled -> the buyer becomes a "new" customer.
    const o1 = await api.post('/api/orders').set(bearer(userToken)).send({ clinicId: clinic.id, items: [{ listingId: listing.body.id, qty: 1 }] });
    expect(o1.status).toBe(201);
    await api.patch(`/api/business/orders/${o1.body.id}/status`).set(bearer(bizToken)).send({ status: 'fulfilled' });

    let cust = find((await api.get('/api/business/customers').set(bearer(bizToken))).body);
    expect(cust).toBeTruthy();
    expect(cust).toMatchObject({ status: 'new', totalOrders: 1 });

    // Second fulfilled order -> they move to "active" (returning).
    const o2 = await api.post('/api/orders').set(bearer(userToken)).send({ clinicId: clinic.id, items: [{ listingId: listing.body.id, qty: 1 }] });
    await api.patch(`/api/business/orders/${o2.body.id}/status`).set(bearer(bizToken)).send({ status: 'fulfilled' });

    cust = find((await api.get('/api/business/customers').set(bearer(bizToken))).body);
    expect(cust).toMatchObject({ status: 'active', totalOrders: 2 });
  });
});
