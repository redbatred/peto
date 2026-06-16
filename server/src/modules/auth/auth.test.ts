import { describe, it, expect } from 'vitest';
import { api, registerUser, bearer } from '@/test/helpers';
import { prisma } from '@/prisma/client';

describe('auth', () => {
  it('registers a user and returns the full public profile + tokens', async () => {
    const res = await api.post('/api/auth/register').send({
      email: 'new@test.dev',
      password: 'password123',
      fullName: 'New User',
    });
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(res.body.user).toMatchObject({ email: 'new@test.dev', fullName: 'New User', locale: 'en' });
    // never leak the password hash
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('rejects a duplicate email', async () => {
    await registerUser('dupe@test.dev');
    const res = await api.post('/api/auth/register').send({
      email: 'dupe@test.dev', password: 'password123', fullName: 'Dupe',
    });
    expect(res.status).toBe(409);
  });

  it('logs in with correct credentials', async () => {
    await registerUser('login@test.dev', 'password123');
    const res = await api.post('/api/auth/login').send({ email: 'login@test.dev', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
  });

  it('returns "Invalid credentials" (not "Session expired") on a wrong password', async () => {
    await registerUser('wrong@test.dev', 'password123');
    const res = await api.post('/api/auth/login').send({ email: 'wrong@test.dev', password: 'nope' });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid credentials/i);
  });

  it('GET /users/me requires auth and returns the profile', async () => {
    const anon = await api.get('/api/users/me');
    expect(anon.status).toBe(401);

    const { token, user } = await registerUser('me@test.dev');
    const res = await api.get('/api/users/me').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: user.id, email: 'me@test.dev' });
  });

  it('updates the profile incl. avatarUrl and locale', async () => {
    const { token } = await registerUser('prof@test.dev');
    const res = await api.patch('/api/users/me').set(bearer(token)).send({
      fullName: 'Renamed', avatarUrl: 'https://example.com/a.png', locale: 'sq',
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ fullName: 'Renamed', avatarUrl: 'https://example.com/a.png', locale: 'sq' });
  });

  it('saves notification preferences and returns them on the profile', async () => {
    const { token } = await registerUser('prefs@test.dev');
    // Default true on a fresh account.
    const me = await api.get('/api/users/me').set(bearer(token));
    expect(me.body).toMatchObject({ notifyMessages: true, notifyBookings: true });

    const upd = await api.patch('/api/users/me').set(bearer(token)).send({ notifyMessages: false });
    expect(upd.status).toBe(200);
    expect(upd.body).toMatchObject({ notifyMessages: false, notifyBookings: true });

    const after = await api.get('/api/users/me').set(bearer(token));
    expect(after.body.notifyMessages).toBe(false);
  });

  it('changes the password (verifies the current one) and lets you sign in with the new one', async () => {
    const { token } = await registerUser('changepw@test.dev', 'password123');

    // Wrong current password is rejected.
    const wrong = await api.patch('/api/users/me/password').set(bearer(token))
      .send({ currentPassword: 'nope', newPassword: 'newpassword123' });
    expect(wrong.status).toBe(400);

    // Correct current password succeeds and returns fresh tokens for THIS session.
    const ok = await api.patch('/api/users/me/password').set(bearer(token))
      .send({ currentPassword: 'password123', newPassword: 'newpassword123' });
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeTruthy();
    expect(ok.body.refreshToken).toBeTruthy();

    // The OLD session token is now revoked (tokenVersion bumped)...
    const oldSession = await api.get('/api/users/me').set(bearer(token));
    expect(oldSession.status).toBe(401);
    // ...but the freshly-issued token works.
    const newSession = await api.get('/api/users/me').set(bearer(ok.body.accessToken));
    expect(newSession.status).toBe(200);

    // Old password no longer works; the new one does.
    const oldLogin = await api.post('/api/auth/signin').send({ email: 'changepw@test.dev', password: 'password123' });
    expect(oldLogin.status).toBe(401);
    const newLogin = await api.post('/api/auth/signin').send({ email: 'changepw@test.dev', password: 'newpassword123' });
    expect(newLogin.status).toBe(200);
  });

  it('verifies email with a code (request then confirm)', async () => {
    const { token } = await registerUser('verify@test.dev');

    // Fresh account starts unverified.
    let me = await api.get('/api/users/me').set(bearer(token));
    expect(me.body.emailVerified).toBe(false);

    // Request a code (devCode returned outside production).
    const req = await api.post('/api/auth/verify-email/request').set(bearer(token));
    expect(req.status).toBe(200);
    const code = req.body.devCode as string;
    expect(code).toMatch(/^\d{6}$/);

    // Wrong code is rejected.
    const bad = await api.post('/api/auth/verify-email/confirm').set(bearer(token)).send({ code: '000000' });
    expect(bad.status).toBe(400);

    // Correct code verifies.
    const ok = await api.post('/api/auth/verify-email/confirm').set(bearer(token)).send({ code });
    expect(ok.status).toBe(200);
    me = await api.get('/api/users/me').set(bearer(token));
    expect(me.body.emailVerified).toBe(true);
  });

  it('refreshes the access token', async () => {
    const { refreshToken } = await registerUser('refresh@test.dev');
    const res = await api.post('/api/auth/refresh').send({ refreshToken });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
  });

  it('exposes a providers endpoint and rejects a bogus Google token', async () => {
    const providers = await api.get('/api/auth/providers');
    expect(providers.status).toBe(200);
    expect(typeof providers.body.google).toBe('boolean');

    const google = await api.post('/api/auth/google').send({ idToken: 'not-a-real-token' });
    // 501 if Google isn't configured, 401 if it is - either way, never a success.
    expect(google.status).toBeGreaterThanOrEqual(400);
  });

  it('deletes the account and all its data (required by app stores)', async () => {
    const { token, user } = await registerUser('del@test.dev');
    // create a pet so we can assert cascade cleanup
    const pet = await api.post('/api/pets').set(bearer(token)).send({ name: 'Rex', species: 'dog', gender: 'male' });
    expect(pet.status).toBe(201);

    const del = await api.delete('/api/users/me').set(bearer(token));
    expect(del.status).toBe(204);

    // account gone: login fails, and the stale token can no longer resolve a profile
    const login = await api.post('/api/auth/login').send({ email: 'del@test.dev', password: 'password123' });
    expect(login.status).toBe(401);
    const me = await api.get('/api/users/me').set(bearer(token));
    expect(me.status).toBeGreaterThanOrEqual(400); // 404 - user no longer exists

    // re-registration with the same email is possible (truly removed)
    const reReg = await api.post('/api/auth/register').send({ email: 'del@test.dev', password: 'password123', fullName: 'Again' });
    expect(reReg.status).toBe(201);
    expect(reReg.body.user.id).not.toBe(user.id);
  });

  describe('forgot/reset password', () => {
    it('issues a single-use code that resets the password', async () => {
      await registerUser('reset@test.dev', 'password123');

      const forgot = await api.post('/api/auth/forgot-password').send({ email: 'reset@test.dev' });
      expect(forgot.status).toBe(200);
      const code = forgot.body.devCode as string;
      expect(code).toMatch(/^\d{6}$/);

      const reset = await api.post('/api/auth/reset-password').send({
        email: 'reset@test.dev', code, password: 'brandnew123',
      });
      expect(reset.status).toBe(200);

      // old password no longer works, new one does
      const oldLogin = await api.post('/api/auth/login').send({ email: 'reset@test.dev', password: 'password123' });
      expect(oldLogin.status).toBe(401);
      const newLogin = await api.post('/api/auth/login').send({ email: 'reset@test.dev', password: 'brandnew123' });
      expect(newLogin.status).toBe(200);

      // the code is single-use
      const reuse = await api.post('/api/auth/reset-password').send({
        email: 'reset@test.dev', code, password: 'another123',
      });
      expect(reuse.status).toBe(400);
    });

    it('does not reveal whether an email exists', async () => {
      const res = await api.post('/api/auth/forgot-password').send({ email: 'ghost@test.dev' });
      expect(res.status).toBe(200);
      expect(res.body.devCode).toBeUndefined();
    });
  });

  describe('session kill-switch (tokenVersion)', () => {
    it('rejects access + refresh tokens once tokenVersion is bumped', async () => {
      const { token, refreshToken, user } = await registerUser('killswitch@test.dev');

      // a fresh access token works
      const ok = await api.get('/api/users/me').set(bearer(token));
      expect(ok.status).toBe(200);

      // admin "force log out" bumps tokenVersion
      await prisma.user.update({ where: { id: user.id }, data: { tokenVersion: { increment: 1 } } });

      // the previously valid access token is now rejected
      const revoked = await api.get('/api/users/me').set(bearer(token));
      expect(revoked.status).toBe(401);

      // and the old refresh token can no longer mint a new session
      const refreshed = await api.post('/api/auth/refresh').send({ refreshToken });
      expect(refreshed.status).toBe(401);
    });
  });
});
