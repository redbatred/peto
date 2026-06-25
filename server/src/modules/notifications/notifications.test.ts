import { describe, it, expect } from 'vitest';
import { api, registerUser, bearer } from '@/test/helpers';
import { prisma } from '@/prisma/client';

describe('notifications inbox', () => {
  it('lists a user\'s notifications with an unread count, and marks them read', async () => {
    const { token, user } = await registerUser('notif-inbox@test.dev');
    await prisma.notification.createMany({
      data: [
        { userId: user.id, type: 'order', title: 'Order confirmed', body: 'Paws Shop', data: { screen: 'order', orderId: 'x' } },
        { userId: user.id, type: 'booking', title: 'Appointment', body: 'Bella', readAt: new Date() },
      ],
    });

    const list = await api.get('/api/notifications').set(bearer(token));
    expect(list.status).toBe(200);
    expect((list.body.items as unknown[]).length).toBe(2);
    expect(list.body.unread).toBe(1);

    expect((await api.post('/api/notifications/read-all').set(bearer(token))).status).toBe(200);
    expect((await api.get('/api/notifications').set(bearer(token))).body.unread).toBe(0);
  });

  it('requires auth', async () => {
    expect((await api.get('/api/notifications')).status).toBe(401);
  });
});
