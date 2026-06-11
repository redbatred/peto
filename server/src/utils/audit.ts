import { prisma } from '@/prisma/client';
import { env } from '@/config/env';

export interface AuditInput {
  actorType: 'admin' | 'user' | 'business' | 'system';
  actorId?: string | null;
  /** email/name snapshot, so the entry stays readable if the actor is deleted */
  actorLabel?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}

/**
 * Append one security-audit entry. Fire-and-forget: callers `void audit(...)`
 * and it never throws into the request path. Skipped under test to avoid racing
 * the per-test table truncation.
 */
export async function audit(entry: AuditInput): Promise<void> {
  if (env.NODE_ENV === 'test') return;
  try {
    await prisma.auditLog.create({
      data: {
        actorType:  entry.actorType,
        actorId:    entry.actorId ?? null,
        actorLabel: entry.actorLabel ?? null,
        action:     entry.action,
        targetType: entry.targetType ?? null,
        targetId:   entry.targetId ?? null,
        metadata:   entry.metadata ? (entry.metadata as object) : undefined,
        ip:         entry.ip ?? null,
      },
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[audit] failed to write entry:', err);
  }
}
