import 'dotenv/config';
import { execSync } from 'child_process';
import { testDatabaseUrl } from '../../vitest.config';

/** Applies migrations to the isolated `peto_test` schema once before all tests. */
export default function setup() {
  const DATABASE_URL = testDatabaseUrl();
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL },
  });
}
