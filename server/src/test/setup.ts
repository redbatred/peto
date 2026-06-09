import { afterAll, afterEach } from 'vitest';
import { prisma } from '@/prisma/client';

/** Wipes every table (except migration bookkeeping) between tests for isolation. */
async function truncateAll() {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'peto_test'
  `;
  const tables = rows.map((r) => r.tablename).filter((t) => t !== '_prisma_migrations');
  if (tables.length === 0) return;
  const list = tables.map((t) => `"peto_test"."${t}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}

afterEach(async () => {
  await truncateAll();
});

afterAll(async () => {
  await prisma.$disconnect();
});
