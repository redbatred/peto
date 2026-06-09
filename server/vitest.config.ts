import 'dotenv/config';
import path from 'path';
import { defineConfig } from 'vitest/config';

/** Run tests against an isolated `peto_test` Postgres schema. */
export function testDatabaseUrl(): string {
  const base = process.env.DATABASE_URL ?? 'postgresql://peto:peto@127.0.0.1:5433/peto?schema=public';
  return base.includes('schema=')
    ? base.replace(/schema=[^&]+/, 'schema=peto_test')
    : base + (base.includes('?') ? '&' : '?') + 'schema=peto_test';
}

export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  test: {
    environment: 'node',
    globalSetup: ['./src/test/globalSetup.ts'],
    setupFiles: ['./src/test/setup.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl(),
    },
    // Tests share one database, so run files serially to avoid cross-talk.
    fileParallelism: false,
    hookTimeout: 30_000,
    testTimeout: 20_000,
  },
});
