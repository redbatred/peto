import { prisma } from '@/prisma/client';

export interface PublicConfig {
  /** When true, everything is free and commission is ignored. */
  freeMode: boolean;
  /** Platform commission percent on bookings (applies only when freeMode is off). */
  commissionPct: number;
}

/** Global app config is a single row (id = 1); we upsert so it always exists. */
export const configService = {
  async get(): Promise<PublicConfig> {
    const row = await prisma.appConfig.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    return { freeMode: row.freeMode, commissionPct: row.commissionPct };
  },

  async update(patch: { freeMode?: boolean; commissionPct?: number }): Promise<PublicConfig> {
    const row = await prisma.appConfig.upsert({ where: { id: 1 }, update: patch, create: { id: 1, ...patch } });
    return { freeMode: row.freeMode, commissionPct: row.commissionPct };
  },
};
