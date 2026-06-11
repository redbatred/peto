import { prisma } from '@/prisma/client';
import { getPresenceSnapshot } from '@/realtime/io';

const PAGE_SIZE = 25;

/** Bucket rows into per-day counts for the last `days` days (UTC). */
function dailySeries(rows: { createdAt: Date }[], days: number): { date: string; count: number }[] {
  const out: { date: string; count: number }[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    out.push({ date: d.toISOString().slice(0, 10), count: 0 });
  }
  const index = new Map(out.map((b, i) => [b.date, i]));
  for (const r of rows) {
    const key = r.createdAt.toISOString().slice(0, 10);
    const i = index.get(key);
    if (i !== undefined) out[i].count++;
  }
  return out;
}

/** Percentage change of `cur` vs `prev`, rounded. Null when there is no baseline. */
function pctDelta(cur: number, prev: number): number | null {
  if (prev === 0) return cur > 0 ? 100 : null;
  return Math.round(((cur - prev) / prev) * 100);
}

/** Sum booking prices grouped by currency (the app allows per-service currencies). */
function sumByCurrency(
  rows: { service: { priceCents: number; currency: string } }[],
): { currency: string; cents: number }[] {
  const totals = new Map<string, number>();
  for (const r of rows) {
    totals.set(r.service.currency, (totals.get(r.service.currency) ?? 0) + r.service.priceCents);
  }
  return [...totals.entries()]
    .map(([currency, cents]) => ({ currency, cents }))
    .sort((a, b) => b.cents - a.cents);
}

export const adminService = {
  // ── Dashboard ──────────────────────────────────────────────────────────────
  async overview() {
    const now = Date.now();
    const since14 = new Date(now - 14 * 86_400_000);
    const since24h = new Date(now - 86_400_000);
    const since7 = new Date(now - 7 * 86_400_000);
    const since14to7 = { gte: since14, lt: since7 }; // the week before last

    const [
      userCount, businessCount, petCount, appointmentCount,
      upcoming, completed, canceled, noShow,
      messageCount, conversationCount, reviewCount,
      openReports, totalReports, blockCount,
      newUsers14, newAppointments14, messages24h,
      recentUsers, recentAppointments, recentReports,
      // Week-over-week growth (this week vs the week before).
      usersThisWeek, usersPrevWeek,
      bizThisWeek, bizPrevWeek,
      bookingsThisWeek, bookingsPrevWeek,
      // Revenue + ratings + leaderboards.
      completedRows, upcomingRows, ratingAgg,
      topClinics, citiesGroup, speciesGroup,
      waitlistCount, waitlistThisWeek,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.businessUser.count(),
      prisma.pet.count(),
      prisma.appointment.count(),
      prisma.appointment.count({ where: { status: 'upcoming' } }),
      prisma.appointment.count({ where: { status: 'completed' } }),
      prisma.appointment.count({ where: { status: 'canceled' } }),
      prisma.appointment.count({ where: { status: 'no_show' } }),
      prisma.message.count(),
      prisma.conversation.count(),
      prisma.review.count(),
      prisma.report.count({ where: { status: 'open' } }),
      prisma.report.count(),
      prisma.block.count(),
      prisma.user.findMany({ where: { createdAt: { gte: since14 } }, select: { createdAt: true } }),
      prisma.appointment.findMany({ where: { createdAt: { gte: since14 } }, select: { createdAt: true } }),
      prisma.message.count({ where: { createdAt: { gte: since24h } } }),
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' }, take: 6,
        select: { id: true, fullName: true, email: true, avatarUrl: true, createdAt: true },
      }),
      prisma.appointment.findMany({
        orderBy: { createdAt: 'desc' }, take: 6,
        select: {
          id: true, status: true, startsAt: true, createdAt: true,
          pet: { select: { name: true, owner: { select: { fullName: true } } } },
          clinic: { select: { name: true } },
          service: { select: { name: true } },
        },
      }),
      prisma.report.findMany({
        orderBy: { createdAt: 'desc' }, take: 6,
        select: { id: true, reason: true, targetType: true, status: true, createdAt: true },
      }),
      prisma.user.count({ where: { createdAt: { gte: since7 } } }),
      prisma.user.count({ where: { createdAt: since14to7 } }),
      prisma.businessUser.count({ where: { createdAt: { gte: since7 } } }),
      prisma.businessUser.count({ where: { createdAt: since14to7 } }),
      prisma.appointment.count({ where: { createdAt: { gte: since7 } } }),
      prisma.appointment.count({ where: { createdAt: since14to7 } }),
      prisma.appointment.findMany({
        where: { status: 'completed' },
        select: { service: { select: { priceCents: true, currency: true } } },
      }),
      prisma.appointment.findMany({
        where: { status: 'upcoming' },
        select: { service: { select: { priceCents: true, currency: true } } },
      }),
      prisma.review.aggregate({ _avg: { rating: true } }),
      prisma.clinic.findMany({
        take: 5,
        orderBy: { appointments: { _count: 'desc' } },
        select: {
          id: true, name: true, city: true, rating: true,
          imageUrl: true, businessUser: { select: { id: true } },
          _count: { select: { appointments: true } },
        },
      }),
      prisma.clinic.groupBy({ by: ['city'], _count: { city: true }, orderBy: { _count: { city: 'desc' } }, take: 6 }),
      prisma.pet.groupBy({ by: ['species'], _count: { species: true }, orderBy: { _count: { species: 'desc' } } }),
      prisma.waitlistEntry.count(),
      prisma.waitlistEntry.count({ where: { createdAt: { gte: since7 } } }),
    ]);

    const presence = getPresenceSnapshot();
    return {
      totals: {
        users: userCount, businesses: businessCount, pets: petCount,
        appointments: appointmentCount, messages: messageCount,
        conversations: conversationCount, reviews: reviewCount,
        blocks: blockCount, reports: totalReports, openReports,
      },
      appointmentsByStatus: { upcoming, completed, canceled, no_show: noShow },
      online: { users: presence.userIds.length, clinics: presence.clinicIds.length },
      messages24h,
      waitlist: { total: waitlistCount, thisWeek: waitlistThisWeek },
      growth: {
        users: { thisWeek: usersThisWeek, delta: pctDelta(usersThisWeek, usersPrevWeek) },
        businesses: { thisWeek: bizThisWeek, delta: pctDelta(bizThisWeek, bizPrevWeek) },
        bookings: { thisWeek: bookingsThisWeek, delta: pctDelta(bookingsThisWeek, bookingsPrevWeek) },
      },
      revenue: {
        earned: sumByCurrency(completedRows),   // from completed bookings
        pipeline: sumByCurrency(upcomingRows),  // booked but not yet completed
      },
      avgRating: Number((ratingAgg._avg.rating ?? 0).toFixed(2)),
      leaderboards: {
        topClinics: topClinics.map((c) => ({
          id: c.id, name: c.name, city: c.city, rating: c.rating, imageUrl: c.imageUrl,
          businessUserId: c.businessUser?.id ?? null,
          bookings: c._count.appointments,
        })),
        cities: citiesGroup.map((g) => ({ label: g.city, value: g._count.city })),
        species: speciesGroup.map((g) => ({ label: g.species, value: g._count.species })),
      },
      series: {
        newUsers: dailySeries(newUsers14, 14),
        newBookings: dailySeries(newAppointments14, 14),
      },
      recent: { users: recentUsers, appointments: recentAppointments, reports: recentReports },
    };
  },

  // ── Users ──────────────────────────────────────────────────────────────────
  async listUsers(page: number, search?: string) {
    const where = search
      ? {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
            { phone: { contains: search } },
          ],
        }
      : {};
    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true, email: true, fullName: true, phone: true, avatarUrl: true,
          locale: true, googleId: true, createdAt: true,
          _count: { select: { pets: true, conversations: true, reviews: true, pushTokens: true } },
        },
      }),
    ]);
    const online = new Set(getPresenceSnapshot().userIds);
    return {
      total, page, pageSize: PAGE_SIZE,
      users: users.map((u) => ({
        ...u,
        googleLinked: Boolean(u.googleId),
        googleId: undefined,
        online: online.has(u.id),
      })),
    };
  },

  async userDetail(id: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true, email: true, fullName: true, phone: true, avatarUrl: true,
        locale: true, googleId: true, createdAt: true, updatedAt: true,
        pets: {
          select: {
            id: true, name: true, species: true, breed: true, photoUrl: true,
            _count: { select: { appointments: true, vaccines: true } },
          },
        },
        reviews: {
          select: { id: true, rating: true, comment: true, createdAt: true, clinic: { select: { name: true } } },
          orderBy: { createdAt: 'desc' }, take: 10,
        },
        _count: { select: { conversations: true, pushTokens: true } },
      },
    });
    if (!user) return null;

    const petIds = user.pets.map((p) => p.id);
    const [appointments, reportsAgainst, reportsBy] = await Promise.all([
      prisma.appointment.findMany({
        where: { petId: { in: petIds } },
        orderBy: { startsAt: 'desc' }, take: 15,
        select: {
          id: true, status: true, startsAt: true, type: true,
          pet: { select: { name: true } },
          clinic: { select: { id: true, name: true } },
          service: { select: { name: true, priceCents: true, currency: true } },
        },
      }),
      prisma.report.count({ where: { targetType: 'user', targetId: id } }),
      prisma.report.count({ where: { reporterType: 'user', reporterId: id } }),
    ]);
    const online = new Set(getPresenceSnapshot().userIds);
    return {
      ...user,
      googleLinked: Boolean(user.googleId),
      googleId: undefined,
      online: online.has(id),
      appointments,
      reportsAgainst,
      reportsBy,
    };
  },

  // ── Pets ───────────────────────────────────────────────────────────────────
  async petDetail(id: string) {
    const pet = await prisma.pet.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, fullName: true, email: true, avatarUrl: true, phone: true } },
        passport: true,
        vaccines: { orderBy: [{ administeredAt: 'desc' }, { dueAt: 'desc' }] },
        medicalRecords: { orderBy: { date: 'desc' } },
        reminders: { orderBy: { dueAt: 'desc' } },
        documents: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!pet) return null;

    const appointments = await prisma.appointment.findMany({
      where: { petId: id },
      orderBy: { startsAt: 'desc' }, take: 20,
      select: {
        id: true, status: true, startsAt: true, type: true, notes: true,
        clinic: { select: { id: true, name: true } },
        service: { select: { name: true, priceCents: true, currency: true } },
      },
    });

    // Medical records and vaccines reference clinics by a loose id; resolve names.
    const clinicIds = [
      ...pet.medicalRecords.map((r) => r.clinicId),
      ...pet.vaccines.map((v) => v.clinicId),
    ].filter((x): x is string => Boolean(x));
    const clinics = clinicIds.length
      ? await prisma.clinic.findMany({ where: { id: { in: clinicIds } }, select: { id: true, name: true } })
      : [];
    const clinicName = new Map(clinics.map((c) => [c.id, c.name]));

    return {
      ...pet,
      appointments,
      medicalRecords: pet.medicalRecords.map((r) => ({
        ...r, clinicName: r.clinicId ? clinicName.get(r.clinicId) ?? null : null,
      })),
      vaccines: pet.vaccines.map((v) => ({
        ...v, clinicName: v.clinicId ? clinicName.get(v.clinicId) ?? null : null,
      })),
    };
  },

  // ── Businesses ─────────────────────────────────────────────────────────────
  async listBusinesses(page: number, search?: string) {
    const where = search
      ? {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
            { clinic: { name: { contains: search, mode: 'insensitive' as const } } },
            { clinic: { city: { contains: search, mode: 'insensitive' as const } } },
          ],
        }
      : {};
    const [total, businesses] = await Promise.all([
      prisma.businessUser.count({ where }),
      prisma.businessUser.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true, email: true, fullName: true, phone: true, createdAt: true,
          pushToken: true,
          clinic: {
            select: {
              id: true, name: true, kind: true, city: true, rating: true, reviewCount: true, imageUrl: true,
              _count: { select: { services: true, appointments: true, conversations: true } },
            },
          },
        },
      }),
    ]);
    const online = new Set(getPresenceSnapshot().clinicIds);
    return {
      total, page, pageSize: PAGE_SIZE,
      businesses: businesses.map((b) => ({
        ...b,
        pushEnabled: Boolean(b.pushToken),
        pushToken: undefined,
        online: online.has(b.clinic.id),
      })),
    };
  },

  async businessDetail(id: string) {
    const biz = await prisma.businessUser.findUnique({
      where: { id },
      select: {
        id: true, email: true, fullName: true, phone: true, createdAt: true, pushToken: true,
        clinic: {
          select: {
            id: true, name: true, kind: true, city: true, addressLine: true, phone: true,
            email: true, websiteUrl: true, description: true, rating: true, reviewCount: true,
            imageUrl: true, openingHours: true,
            services: {
              select: { id: true, name: true, category: true, durationMin: true, priceCents: true, currency: true },
            },
            reviews: {
              orderBy: { createdAt: 'desc' }, take: 10,
              select: { id: true, rating: true, comment: true, createdAt: true, user: { select: { fullName: true } } },
            },
            _count: { select: { appointments: true, conversations: true, blocks: true } },
          },
        },
      },
    });
    if (!biz) return null;

    const [appointments, reportsAgainst] = await Promise.all([
      prisma.appointment.findMany({
        where: { clinicId: biz.clinic.id },
        orderBy: { startsAt: 'desc' }, take: 15,
        select: {
          id: true, status: true, startsAt: true, type: true,
          pet: { select: { name: true, owner: { select: { id: true, fullName: true } } } },
          service: { select: { name: true, priceCents: true, currency: true } },
        },
      }),
      prisma.report.count({ where: { targetType: 'clinic', targetId: biz.clinic.id } }),
    ]);
    const online = new Set(getPresenceSnapshot().clinicIds);
    return {
      ...biz,
      pushEnabled: Boolean(biz.pushToken),
      pushToken: undefined,
      online: online.has(biz.clinic.id),
      appointments,
      reportsAgainst,
    };
  },

  // ── Appointments ───────────────────────────────────────────────────────────
  async listAppointments(page: number, status?: string, search?: string) {
    const where = {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { pet: { name: { contains: search, mode: 'insensitive' as const } } },
              { pet: { owner: { fullName: { contains: search, mode: 'insensitive' as const } } } },
              { clinic: { name: { contains: search, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
    };
    const [total, appointments] = await Promise.all([
      prisma.appointment.count({ where }),
      prisma.appointment.findMany({
        where,
        orderBy: { startsAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true, status: true, type: true, startsAt: true, endsAt: true, createdAt: true, notes: true,
          pet: { select: { id: true, name: true, species: true, owner: { select: { id: true, fullName: true } } } },
          clinic: { select: { id: true, name: true, city: true } },
          service: { select: { name: true, priceCents: true, currency: true } },
        },
      }),
    ]);
    return { total, page, pageSize: PAGE_SIZE, appointments };
  },

  // ── Reports / disputes ─────────────────────────────────────────────────────
  async listReports(page: number, status?: string) {
    const where = status ? { status } : {};
    const [total, reports] = await Promise.all([
      prisma.report.count({ where }),
      prisma.report.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
    ]);

    // Resolve human names for reporters and targets (no FKs by design).
    const userIds = new Set<string>();
    const clinicIds = new Set<string>();
    for (const r of reports) {
      (r.reporterType === 'user' ? userIds : clinicIds).add(r.reporterId);
      if (r.targetType === 'user') userIds.add(r.targetId);
      if (r.targetType === 'clinic') clinicIds.add(r.targetId);
    }
    const [users, clinics] = await Promise.all([
      prisma.user.findMany({ where: { id: { in: [...userIds] } }, select: { id: true, fullName: true } }),
      prisma.clinic.findMany({ where: { id: { in: [...clinicIds] } }, select: { id: true, name: true } }),
    ]);
    const userName = new Map(users.map((u) => [u.id, u.fullName]));
    const clinicName = new Map(clinics.map((c) => [c.id, c.name]));
    const nameOf = (kind: string, id: string) =>
      kind === 'user' ? (userName.get(id) ?? 'Deleted user')
      : kind === 'clinic' || kind === 'business' ? (clinicName.get(id) ?? 'Deleted clinic')
      : null;

    return {
      total, page, pageSize: PAGE_SIZE,
      reports: reports.map((r) => ({
        ...r,
        reporterName: nameOf(r.reporterType, r.reporterId),
        targetName: nameOf(r.targetType, r.targetId),
      })),
    };
  },

  async updateReport(id: string, data: { status?: string; adminNote?: string }) {
    const resolved = data.status === 'resolved' || data.status === 'dismissed';
    return prisma.report.update({
      where: { id },
      data: { ...data, ...(resolved ? { resolvedAt: new Date() } : {}) },
    });
  },

  /** Everything we can surface about one dispute: both parties' profiles, the
   *  reported content, the conversation between them, block status and history. */
  async reportDetail(id: string) {
    const report = await prisma.report.findUnique({ where: { id } });
    if (!report) return null;

    const userMini = (uid: string) =>
      prisma.user.findUnique({
        where: { id: uid },
        select: { id: true, fullName: true, email: true, phone: true, avatarUrl: true, createdAt: true },
      });
    const clinicMini = (cid: string) =>
      prisma.clinic.findUnique({
        where: { id: cid },
        select: {
          id: true, name: true, city: true, kind: true, imageUrl: true, addressLine: true,
          businessUser: { select: { id: true, fullName: true, email: true } },
        },
      });

    // The two parties involved, derived from reporter + target.
    let userId: string | null = null;
    let clinicId: string | null = null;
    let reportedMessage: unknown = null;
    let reportedReview: unknown = null;

    if (report.reporterType === 'user') userId = report.reporterId;
    else clinicId = report.reporterId; // 'business' reporter id is a clinicId

    switch (report.targetType) {
      case 'user':
        userId = userId ?? report.targetId;
        break;
      case 'clinic':
        clinicId = clinicId ?? report.targetId;
        break;
      case 'message': {
        const msg = await prisma.message.findUnique({
          where: { id: report.targetId },
          select: {
            id: true, senderType: true, body: true, mediaUrl: true, mediaType: true,
            fileName: true, createdAt: true, conversationId: true,
            conversation: { select: { userId: true, clinicId: true } },
          },
        });
        if (msg) {
          userId = userId ?? msg.conversation.userId;
          clinicId = clinicId ?? msg.conversation.clinicId;
          const { conversation, ...rest } = msg;
          void conversation;
          reportedMessage = rest;
        }
        break;
      }
      case 'conversation': {
        const convo = await prisma.conversation.findUnique({
          where: { id: report.targetId },
          select: { userId: true, clinicId: true },
        });
        if (convo) {
          userId = userId ?? convo.userId;
          clinicId = clinicId ?? convo.clinicId;
        }
        break;
      }
      case 'review': {
        const rev = await prisma.review.findUnique({
          where: { id: report.targetId },
          select: {
            id: true, rating: true, comment: true, createdAt: true, userId: true, clinicId: true,
            user: { select: { fullName: true } }, clinic: { select: { name: true } },
          },
        });
        if (rev) {
          userId = userId ?? rev.userId;
          clinicId = clinicId ?? rev.clinicId;
          reportedReview = rev;
        }
        break;
      }
    }

    const [user, clinic] = await Promise.all([
      userId ? userMini(userId) : Promise.resolve(null),
      clinicId ? clinicMini(clinicId) : Promise.resolve(null),
    ]);

    // The thread between the two parties (dispute context).
    let conversation: { id: string; createdAt: Date; messages: unknown[] } | null = null;
    if (userId && clinicId) {
      const convo = await prisma.conversation.findUnique({
        where: { userId_clinicId: { userId, clinicId } },
        select: { id: true, createdAt: true },
      });
      if (convo) {
        const messages = await prisma.message.findMany({
          where: { conversationId: convo.id },
          orderBy: { createdAt: 'desc' }, take: 40,
          select: {
            id: true, senderType: true, body: true, mediaUrl: true, mediaType: true,
            fileName: true, createdAt: true, readAt: true,
          },
        });
        conversation = { ...convo, messages: messages.reverse() };
      }
    }

    const partyIds = [userId, clinicId, report.reporterId, report.targetId].filter(Boolean) as string[];
    const [blocks, relatedReports, targetReportCount] = await Promise.all([
      userId && clinicId
        ? prisma.block.findMany({ where: { userId, clinicId }, select: { blockedBy: true, createdAt: true } })
        : Promise.resolve([]),
      prisma.report.findMany({
        where: {
          id: { not: report.id },
          OR: [{ reporterId: { in: partyIds } }, { targetId: { in: partyIds } }],
        },
        orderBy: { createdAt: 'desc' }, take: 20,
        select: { id: true, reporterType: true, targetType: true, reason: true, status: true, createdAt: true },
      }),
      prisma.report.count({ where: { targetType: report.targetType, targetId: report.targetId } }),
    ]);

    return {
      report,
      user,
      clinic,
      reportedMessage,
      reportedReview,
      conversation,
      blocks,
      relatedReports,
      targetReportCount,
    };
  },

  // ── Security ────────────────────────────────────────────────────────────────
  /** Force-logout a pet owner everywhere by bumping their token version. */
  async revokeUserSessions(userId: string) {
    return prisma.user.update({
      where:  { id: userId },
      data:   { tokenVersion: { increment: 1 } },
      select: { id: true, fullName: true, email: true, tokenVersion: true },
    });
  },

  /** Force-logout a business everywhere by bumping their token version. */
  async revokeBusinessSessions(businessUserId: string) {
    return prisma.businessUser.update({
      where:  { id: businessUserId },
      data:   { tokenVersion: { increment: 1 } },
      select: { id: true, fullName: true, email: true, tokenVersion: true },
    });
  },

  async listAudit(page: number, actorType?: string) {
    const where = actorType && actorType !== 'all' ? { actorType } : {};
    const [total, entries] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
    ]);
    return { total, page, pageSize: PAGE_SIZE, entries };
  },

  // ── Presence ───────────────────────────────────────────────────────────────
  async presence() {
    const snap = getPresenceSnapshot();
    const [users, clinics] = await Promise.all([
      prisma.user.findMany({
        where: { id: { in: snap.userIds } },
        select: { id: true, fullName: true, email: true, avatarUrl: true },
      }),
      prisma.clinic.findMany({
        where: { id: { in: snap.clinicIds } },
        select: { id: true, name: true, city: true, imageUrl: true, businessUser: { select: { id: true } } },
      }),
    ]);
    return { users, clinics };
  },
};
