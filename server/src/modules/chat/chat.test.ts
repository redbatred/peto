import { describe, it, expect } from 'vitest';
import { api, registerUser, registerBusiness, bearer } from '@/test/helpers';

describe('chat', () => {
  it('runs a full consumer ↔ business conversation with unread tracking', async () => {
    const { token: bizToken, clinic } = await registerBusiness('cbiz@test.dev');
    const { token: userToken } = await registerUser('cuser@test.dev');

    // Consumer opens a conversation with the clinic.
    const convoRes = await api.post('/api/chat/conversations').set(bearer(userToken)).send({ clinicId: clinic.id });
    expect(convoRes.status).toBe(201);
    const conversationId = convoRes.body.id as string;

    // Get-or-create is idempotent.
    const again = await api.post('/api/chat/conversations').set(bearer(userToken)).send({ clinicId: clinic.id });
    expect(again.body.id).toBe(conversationId);

    // Consumer sends a message.
    const send = await api
      .post(`/api/chat/conversations/${conversationId}/messages`)
      .set(bearer(userToken))
      .send({ body: 'Hello clinic' });
    expect(send.status).toBe(201);
    expect(send.body).toMatchObject({ senderType: 'user', body: 'Hello clinic' });

    // Business sees the conversation with unread = 1.
    const bizList = await api.get('/api/business/chat/conversations').set(bearer(bizToken));
    expect(bizList.status).toBe(200);
    expect(bizList.body).toHaveLength(1);
    expect(bizList.body[0]).toMatchObject({ unreadCount: 1 });
    expect(bizList.body[0].customer.id).toBeTruthy();

    // Business opens the thread (marks the user's message read) and replies.
    const thread = await api.get(`/api/business/chat/conversations/${conversationId}/messages`).set(bearer(bizToken));
    expect(thread.status).toBe(200);
    expect(thread.body.messages).toHaveLength(1);

    const reply = await api
      .post(`/api/business/chat/conversations/${conversationId}/messages`)
      .set(bearer(bizToken))
      .send({ body: 'Hi there!' });
    expect(reply.status).toBe(201);
    expect(reply.body.senderType).toBe('business');

    // Consumer now has unread = 1 with the reply as the last message.
    const userList = await api.get('/api/chat/conversations').set(bearer(userToken));
    expect(userList.body[0]).toMatchObject({ unreadCount: 1 });
    expect(userList.body[0].lastMessage.body).toBe('Hi there!');
  });

  it('forbids access to a conversation you do not own', async () => {
    const { clinic } = await registerBusiness('cbiz2@test.dev');
    const { token: owner } = await registerUser('owner@test.dev');
    const { token: stranger } = await registerUser('stranger@test.dev');

    const convo = await api.post('/api/chat/conversations').set(bearer(owner)).send({ clinicId: clinic.id });
    const res = await api
      .get(`/api/chat/conversations/${convo.body.id}/messages`)
      .set(bearer(stranger));
    expect(res.status).toBe(403);
  });

  it('requires auth', async () => {
    const res = await api.get('/api/chat/conversations');
    expect(res.status).toBe(401);
  });

  describe('moderation (block + report)', () => {
    it('blocking stops messaging from both sides until unblocked', async () => {
      const { token: bizToken, clinic } = await registerBusiness('mbiz@test.dev');
      const { token: userToken } = await registerUser('muser@test.dev');
      const convo = await api.post('/api/chat/conversations').set(bearer(userToken)).send({ clinicId: clinic.id });
      const id = convo.body.id;
      await api.post(`/api/chat/conversations/${id}/messages`).set(bearer(userToken)).send({ body: 'hi' });

      // User blocks the clinic.
      const block = await api.post(`/api/chat/conversations/${id}/block`).set(bearer(userToken));
      expect(block.status).toBe(204);

      // Neither side can send now.
      const userSend = await api.post(`/api/chat/conversations/${id}/messages`).set(bearer(userToken)).send({ body: 'again' });
      expect(userSend.status).toBe(403);
      const bizSend = await api.post(`/api/business/chat/conversations/${id}/messages`).set(bearer(bizToken)).send({ body: 'hello?' });
      expect(bizSend.status).toBe(403);

      // The thread reflects the block.
      const thread = await api.get(`/api/chat/conversations/${id}/messages`).set(bearer(userToken));
      expect(thread.body).toMatchObject({ blocked: true, blockedByMe: true });

      // The business (who did NOT block) cannot unblock.
      const bizUnblock = await api.delete(`/api/business/chat/conversations/${id}/block`).set(bearer(bizToken));
      expect(bizUnblock.status).toBe(403);

      // The blocker unblocks; messaging resumes.
      const unblock = await api.delete(`/api/chat/conversations/${id}/block`).set(bearer(userToken));
      expect(unblock.status).toBe(204);
      const resend = await api.post(`/api/chat/conversations/${id}/messages`).set(bearer(userToken)).send({ body: 'back' });
      expect(resend.status).toBe(201);
    });

    it('records reports from both sides', async () => {
      const { token: userToken } = await registerUser('ruser@test.dev');
      const r1 = await api.post('/api/reports').set(bearer(userToken)).send({
        targetType: 'clinic', targetId: 'some-clinic', reason: 'inappropriate',
      });
      expect(r1.status).toBe(201);
      expect(r1.body.id).toBeTruthy();

      const { token: bizToken } = await registerBusiness('rbiz@test.dev');
      const r2 = await api.post('/api/business/reports').set(bearer(bizToken)).send({
        targetType: 'user', targetId: 'some-user', reason: 'spam', note: 'sending junk',
      });
      expect(r2.status).toBe(201);
    });

    it('rejects an invalid report reason', async () => {
      const { token } = await registerUser('rbad@test.dev');
      const res = await api.post('/api/reports').set(bearer(token)).send({
        targetType: 'clinic', targetId: 'x', reason: 'not-a-reason',
      });
      expect(res.status).toBe(400);
    });
  });
});
