import supertest from 'supertest';
import { app } from '@/app';

export const api = supertest(app);

interface AuthedUser {
  token: string;
  refreshToken: string;
  user: { id: string; email: string; fullName: string };
}

/** Registers a consumer and returns tokens + user. */
export async function registerUser(
  email = 'user@test.dev',
  password = 'password123',
  fullName = 'Test User',
): Promise<AuthedUser> {
  const res = await api.post('/api/auth/register').send({ email, password, fullName });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${res.text}`);
  return { token: res.body.accessToken, refreshToken: res.body.refreshToken, user: res.body.user };
}

/** Registers a business (creates a clinic) and returns token + clinic. */
export async function registerBusiness(email = 'biz@test.dev') {
  const res = await api.post('/api/business/auth/signup').send({
    email,
    password: 'password123',
    fullName: 'Clinic Owner',
    clinicName: 'Test Clinic',
    kind: 'vet',
    addressLine: 'St 1',
    city: 'Tirana',
    phone: '+355690000000',
  });
  if (res.status !== 201) throw new Error(`biz signup failed: ${res.status} ${res.text}`);
  return {
    token: res.body.accessToken as string,
    clinic: res.body.clinic as { id: string; name: string },
  };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
