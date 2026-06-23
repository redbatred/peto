import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '@/config/env';
import { prisma } from '@/prisma/client';
import { HttpError } from '@/middleware/error';
import { requireAdmin, type AdminRequest } from './admin.middleware';
import { adminService } from './admin.service';
import { isAdminPushConfigured, notifyAdmins } from './admin.push';
import { waitlistService } from '@/modules/waitlist/waitlist.service';
import { configService } from '@/modules/config/config.service';
import { commissionService } from '@/modules/commissions/commission.service';
import { audit } from '@/utils/audit';

const router = Router();

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const pageQuery = (q: unknown) => Math.max(1, Number((q as string) ?? 1) || 1);

/** Readable label for the acting admin in audit entries. */
const adminLabel = async (id?: string): Promise<string | null> =>
  id ? (await prisma.adminUser.findUnique({ where: { id }, select: { email: true } }))?.email ?? null : null;

/** Brute-force guard: the admin login is the panel's front door. */
const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many attempts. Try again later.' },
});

// ── Auth ─────────────────────────────────────────────────────────────────────
router.post('/auth/login', adminLoginLimiter, async (req, res, next) => {
  try {
    if (!env.ADMIN_JWT_SECRET) throw new HttpError(503, 'Admin panel is not configured');
    const { email, password } = loginSchema.parse(req.body);

    const admin = await prisma.adminUser.findUnique({ where: { email: email.toLowerCase() } });
    // Hash a dummy on miss so response timing doesn't reveal which emails exist.
    const hash = admin?.passwordHash ?? '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv';
    const ok = await bcrypt.compare(password, hash);
    if (!admin || !ok) throw new HttpError(401, 'Invalid credentials');

    await prisma.adminUser.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } });
    const token = jwt.sign({ sub: admin.id, adm: true }, env.ADMIN_JWT_SECRET, {
      expiresIn: env.ADMIN_JWT_TTL,
    } as jwt.SignOptions);
    void audit({ actorType: 'admin', actorId: admin.id, actorLabel: admin.email, action: 'admin.login', ip: req.ip });
    res.json({
      token,
      admin: { id: admin.id, email: admin.email, fullName: admin.fullName },
    });
  } catch (err) { next(err); }
});

// Everything below requires an admin session.
router.use(requireAdmin);

router.get('/me', async (req: AdminRequest, res, next) => {
  try {
    const admin = await prisma.adminUser.findUnique({
      where: { id: req.adminId! },
      select: { id: true, email: true, fullName: true, lastLoginAt: true },
    });
    if (!admin) throw new HttpError(401, 'Unauthorized');
    res.json(admin);
  } catch (err) { next(err); }
});

router.patch('/me/password', async (req: AdminRequest, res, next) => {
  try {
    const { currentPassword, newPassword } = z
      .object({ currentPassword: z.string().min(1), newPassword: z.string().min(10) })
      .parse(req.body);
    const admin = await prisma.adminUser.findUnique({ where: { id: req.adminId! } });
    if (!admin || !(await bcrypt.compare(currentPassword, admin.passwordHash))) {
      throw new HttpError(401, 'Current password is incorrect');
    }
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { passwordHash: await bcrypt.hash(newPassword, 12) },
    });
    void audit({ actorType: 'admin', actorId: admin.id, actorLabel: admin.email, action: 'admin.password_change', ip: req.ip });
    res.status(204).send();
  } catch (err) { next(err); }
});

// ── Data ─────────────────────────────────────────────────────────────────────
router.get('/overview', async (_req, res, next) => {
  try { res.json(await adminService.overview()); } catch (err) { next(err); }
});

router.get('/users', async (req, res, next) => {
  try {
    res.json(await adminService.listUsers(pageQuery(req.query.page), req.query.search as string | undefined));
  } catch (err) { next(err); }
});

router.get('/users/:id', async (req, res, next) => {
  try {
    const user = await adminService.userDetail(req.params.id);
    if (!user) throw new HttpError(404, 'User not found');
    res.json(user);
  } catch (err) { next(err); }
});

router.get('/businesses', async (req, res, next) => {
  try {
    res.json(await adminService.listBusinesses(pageQuery(req.query.page), req.query.search as string | undefined));
  } catch (err) { next(err); }
});

router.get('/businesses/:id', async (req, res, next) => {
  try {
    const biz = await adminService.businessDetail(req.params.id);
    if (!biz) throw new HttpError(404, 'Business not found');
    res.json(biz);
  } catch (err) { next(err); }
});

router.get('/pets/:id', async (req, res, next) => {
  try {
    const pet = await adminService.petDetail(req.params.id);
    if (!pet) throw new HttpError(404, 'Pet not found');
    res.json(pet);
  } catch (err) { next(err); }
});

router.get('/appointments', async (req, res, next) => {
  try {
    res.json(await adminService.listAppointments(
      pageQuery(req.query.page),
      req.query.status as string | undefined,
      req.query.search as string | undefined,
    ));
  } catch (err) { next(err); }
});

router.get('/reports', async (req, res, next) => {
  try {
    res.json(await adminService.listReports(pageQuery(req.query.page), req.query.status as string | undefined));
  } catch (err) { next(err); }
});

router.get('/reports/:id', async (req, res, next) => {
  try {
    const detail = await adminService.reportDetail(req.params.id);
    if (!detail) throw new HttpError(404, 'Report not found');
    res.json(detail);
  } catch (err) { next(err); }
});

router.patch('/reports/:id', async (req: AdminRequest, res, next) => {
  try {
    const data = z
      .object({
        status: z.enum(['open', 'reviewing', 'resolved', 'dismissed']).optional(),
        adminNote: z.string().max(2000).optional(),
      })
      .parse(req.body);
    const updated = await adminService.updateReport(req.params.id, data);
    void audit({
      actorType: 'admin', actorId: req.adminId, actorLabel: await adminLabel(req.adminId),
      action: 'admin.report_update', targetType: 'report', targetId: req.params.id,
      metadata: { status: data.status }, ip: req.ip,
    });
    res.json(updated);
  } catch (err) { next(err); }
});

// ── Security: force-logout (kill-switch) + audit trail ───────────────────────
router.post('/users/:id/revoke-sessions', async (req: AdminRequest, res, next) => {
  try {
    const user = await adminService.revokeUserSessions(req.params.id);
    void audit({
      actorType: 'admin', actorId: req.adminId, actorLabel: await adminLabel(req.adminId),
      action: 'admin.revoke_sessions', targetType: 'user', targetId: user.id,
      metadata: { email: user.email }, ip: req.ip,
    });
    res.json({ ok: true, tokenVersion: user.tokenVersion });
  } catch (err) { next(err); }
});

router.post('/businesses/:id/revoke-sessions', async (req: AdminRequest, res, next) => {
  try {
    const biz = await adminService.revokeBusinessSessions(req.params.id);
    void audit({
      actorType: 'admin', actorId: req.adminId, actorLabel: await adminLabel(req.adminId),
      action: 'admin.revoke_sessions', targetType: 'business', targetId: biz.id,
      metadata: { email: biz.email }, ip: req.ip,
    });
    res.json({ ok: true, tokenVersion: biz.tokenVersion });
  } catch (err) { next(err); }
});

router.get('/audit', async (req, res, next) => {
  try {
    res.json(await adminService.listAudit(pageQuery(req.query.page), req.query.actorType as string | undefined));
  } catch (err) { next(err); }
});

router.get('/waitlist', async (req, res, next) => {
  try {
    res.json(await waitlistService.list(
      pageQuery(req.query.page),
      25,
      req.query.search as string | undefined,
      req.query.kind as string | undefined,
    ));
  } catch (err) { next(err); }
});

router.get('/presence', async (_req, res, next) => {
  try { res.json(await adminService.presence()); } catch (err) { next(err); }
});

// ── Web Push ─────────────────────────────────────────────────────────────────
router.get('/push/key', (_req, res) => {
  res.json({ configured: isAdminPushConfigured, publicKey: env.VAPID_PUBLIC_KEY ?? null });
});

router.post('/push/subscribe', async (req: AdminRequest, res, next) => {
  try {
    const sub = z
      .object({
        endpoint: z.string().url(),
        keys: z.object({ p256dh: z.string(), auth: z.string() }),
      })
      .parse(req.body);
    await prisma.adminPushSub.upsert({
      where:  { endpoint: sub.endpoint },
      create: { endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, adminId: req.adminId! },
      update: { p256dh: sub.keys.p256dh, auth: sub.keys.auth, adminId: req.adminId! },
    });
    res.status(204).send();
  } catch (err) { next(err); }
});

router.post('/push/unsubscribe', async (req: AdminRequest, res, next) => {
  try {
    const { endpoint } = z.object({ endpoint: z.string() }).parse(req.body);
    await prisma.adminPushSub.deleteMany({ where: { endpoint, adminId: req.adminId! } });
    res.status(204).send();
  } catch (err) { next(err); }
});

router.post('/push/test', async (_req, res, next) => {
  try {
    await notifyAdmins({ title: 'Peto Admin', body: 'Push notifications are working.', type: 'report', url: '/' });
    res.status(204).send();
  } catch (err) { next(err); }
});

// ── Global app config: free mode + commission ────────────────────────────────
router.get('/config', async (_req: AdminRequest, res, next) => {
  try { res.json(await configService.get()); } catch (err) { next(err); }
});

router.patch('/config', async (req: AdminRequest, res, next) => {
  try {
    const patch = z
      .object({
        freeMode: z.boolean().optional(),
        commissionPct: z.number().min(0).max(100).optional(),
      })
      .parse(req.body);
    const config = await configService.update(patch);
    void audit({
      actorType: 'admin', actorId: req.adminId, actorLabel: await adminLabel(req.adminId),
      action: 'admin.config_update', metadata: patch, ip: req.ip,
    });
    res.json(config);
  } catch (err) { next(err); }
});

// ── Commissions: per-clinic ledger + statement issuance / settlement ──────────
router.get('/commissions', async (_req: AdminRequest, res, next) => {
  try { res.json(await commissionService.adminOverview()); } catch (err) { next(err); }
});

router.get('/commissions/:clinicId', async (req: AdminRequest, res, next) => {
  try { res.json(await commissionService.adminClinicLedger(req.params.clinicId)); } catch (err) { next(err); }
});

// Roll the clinic's pending commission into per-currency statements.
router.post('/commissions/:clinicId/issue', async (req: AdminRequest, res, next) => {
  try {
    const result = await commissionService.issueForClinic(req.params.clinicId);
    void audit({
      actorType: 'admin', actorId: req.adminId, actorLabel: await adminLabel(req.adminId),
      action: 'admin.commission_issue', targetType: 'clinic', targetId: req.params.clinicId,
      metadata: { statements: result.statements.length }, ip: req.ip,
    });
    res.json(result);
  } catch (err) { next(err); }
});

// Mark a statement settled (Phase 1: manual / out-of-band).
router.post('/statements/:id/pay', async (req: AdminRequest, res, next) => {
  try {
    const note = typeof (req.body as { note?: unknown }).note === 'string' ? (req.body as { note: string }).note : undefined;
    const statement = await commissionService.markStatementPaid(req.params.id, note);
    void audit({
      actorType: 'admin', actorId: req.adminId, actorLabel: await adminLabel(req.adminId),
      action: 'admin.statement_paid', targetType: 'statement', targetId: req.params.id,
      metadata: { note }, ip: req.ip,
    });
    res.json(statement);
  } catch (err) { next(err); }
});

export default router;
