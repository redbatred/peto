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

  describe('WhatsApp-parity features', () => {
    async function setup(prefix: string) {
      const { token: biz, clinic } = await registerBusiness(`${prefix}biz@test.dev`);
      const { token: user } = await registerUser(`${prefix}user@test.dev`);
      const convo = await api.post('/api/chat/conversations').set(bearer(user)).send({ clinicId: clinic.id });
      return { biz, user, clinic, id: convo.body.id as string };
    }

    it('reacts to a message (toggle), edits and deletes for everyone', async () => {
      const { user, id } = await setup('wa1');
      const msg = (await api.post(`/api/chat/conversations/${id}/messages`).set(bearer(user)).send({ body: 'hello' })).body;

      // React, then re-tap the same emoji to clear it.
      let r = await api.post(`/api/chat/conversations/${id}/messages/${msg.id}/react`).set(bearer(user)).send({ emoji: '❤️' });
      expect(r.status).toBe(200);
      let thread = await api.get(`/api/chat/conversations/${id}/messages`).set(bearer(user));
      expect(thread.body.messages[0].reactions).toEqual([{ senderType: 'user', emoji: '❤️' }]);
      await api.post(`/api/chat/conversations/${id}/messages/${msg.id}/react`).set(bearer(user)).send({ emoji: '❤️' });
      thread = await api.get(`/api/chat/conversations/${id}/messages`).set(bearer(user));
      expect(thread.body.messages[0].reactions).toEqual([]);

      // Edit the text.
      const edit = await api.patch(`/api/chat/conversations/${id}/messages/${msg.id}`).set(bearer(user)).send({ body: 'hello (edited)' });
      expect(edit.status).toBe(200);
      thread = await api.get(`/api/chat/conversations/${id}/messages`).set(bearer(user));
      expect(thread.body.messages[0].body).toBe('hello (edited)');
      expect(thread.body.messages[0].editedAt).toBeTruthy();

      // Delete for everyone -> tombstone.
      const del = await api.delete(`/api/chat/conversations/${id}/messages/${msg.id}?scope=everyone`).set(bearer(user));
      expect(del.status).toBe(200);
      thread = await api.get(`/api/chat/conversations/${id}/messages`).set(bearer(user));
      expect(thread.body.messages[0]).toMatchObject({ deleted: true, body: '' });
    });

    it('only the author can edit / delete-for-everyone', async () => {
      const { user, biz, id } = await setup('wa2');
      const msg = (await api.post(`/api/chat/conversations/${id}/messages`).set(bearer(user)).send({ body: 'mine' })).body;
      const edit = await api.patch(`/api/business/chat/conversations/${id}/messages/${msg.id}`).set(bearer(biz)).send({ body: 'hijack' });
      expect(edit.status).toBe(403);
      const del = await api.delete(`/api/business/chat/conversations/${id}/messages/${msg.id}?scope=everyone`).set(bearer(biz));
      expect(del.status).toBe(403);
    });

    it('delete-for-me hides the message only for that side', async () => {
      const { user, biz, id } = await setup('wa3');
      const msg = (await api.post(`/api/business/chat/conversations/${id}/messages`).set(bearer(biz)).send({ body: 'visible?' })).body;
      const del = await api.delete(`/api/chat/conversations/${id}/messages/${msg.id}?scope=me`).set(bearer(user));
      expect(del.status).toBe(200);
      // Hidden for the user...
      const uThread = await api.get(`/api/chat/conversations/${id}/messages`).set(bearer(user));
      expect(uThread.body.messages.find((m: { id: string }) => m.id === msg.id)).toBeUndefined();
      // ...still visible for the business.
      const bThread = await api.get(`/api/business/chat/conversations/${id}/messages`).set(bearer(biz));
      expect(bThread.body.messages.find((m: { id: string }) => m.id === msg.id)).toBeTruthy();
    });

    it('stars (per side) and searches', async () => {
      const { biz, user, id } = await setup('wa4');
      await api.post(`/api/chat/conversations/${id}/messages`).set(bearer(user)).send({ body: 'find the needle here' });
      const msg = (await api.post(`/api/chat/conversations/${id}/messages`).set(bearer(user)).send({ body: 'unrelated' })).body;

      const star = await api.post(`/api/chat/conversations/${id}/messages/${msg.id}/star`).set(bearer(user)).send({ starred: true });
      expect(star.status).toBe(200);
      const thread = await api.get(`/api/chat/conversations/${id}/messages`).set(bearer(user));
      expect(thread.body.messages.find((m: { id: string }) => m.id === msg.id).starred).toBe(true);

      // The starred-list endpoint returns the user's starred message...
      const starred = await api.get(`/api/chat/conversations/${id}/starred`).set(bearer(user));
      expect(starred.status).toBe(200);
      expect(starred.body.messages).toHaveLength(1);
      expect(starred.body.messages[0].id).toBe(msg.id);
      // ...but stars are per-side: the business sees none of the user's stars.
      const bizStarred = await api.get(`/api/business/chat/conversations/${id}/starred`).set(bearer(biz));
      expect(bizStarred.body.messages).toHaveLength(0);

      const search = await api.get(`/api/chat/conversations/${id}/search?q=needle`).set(bearer(user));
      expect(search.status).toBe(200);
      expect(search.body.messages).toHaveLength(1);
      expect(search.body.messages[0].body).toContain('needle');
    });

    it('manages conversation-list flags (pin/mute/archive/mark-unread) and clears a chat', async () => {
      const { biz, user, id } = await setup('wa7');
      await api.post(`/api/chat/conversations/${id}/messages`).set(bearer(user)).send({ body: 'hello there' });

      // Pin + mute + archive + mark-unread, then read them back from the list.
      const patch = await api.patch(`/api/chat/conversations/${id}`).set(bearer(user))
        .send({ pinned: true, muted: true, archived: true, unread: true });
      expect(patch.status).toBe(200);
      let list = await api.get('/api/chat/conversations').set(bearer(user));
      expect(list.body.find((c: { id: string }) => c.id === id)).toMatchObject({
        pinned: true, muted: true, archived: true, markedUnread: true,
      });

      // Flags are per-side: the business still sees its own defaults.
      const bizList = await api.get('/api/business/chat/conversations').set(bearer(biz));
      expect(bizList.body.find((c: { id: string }) => c.id === id)).toMatchObject({ pinned: false, archived: false });

      // Clearing the chat hides the user's history (per side) and drops the preview.
      const clr = await api.delete(`/api/chat/conversations/${id}`).set(bearer(user));
      expect(clr.status).toBe(200);
      list = await api.get('/api/chat/conversations').set(bearer(user));
      expect(list.body.find((c: { id: string }) => c.id === id).lastMessage).toBeNull();
      const thread = await api.get(`/api/chat/conversations/${id}/messages`).set(bearer(user));
      expect(thread.body.messages).toHaveLength(0);
      // The business side still sees the message (clear is per-side).
      const bizThread = await api.get(`/api/business/chat/conversations/${id}/messages`).set(bearer(biz));
      expect(bizThread.body.messages.length).toBeGreaterThan(0);
    });

    it('sends a shared location (no body/media) and returns its coordinates', async () => {
      const { user, id } = await setup('wa8');
      const sent = await api.post(`/api/chat/conversations/${id}/messages`).set(bearer(user))
        .send({ mediaType: 'location', latitude: 41.3275, longitude: 19.8187 });
      expect(sent.status).toBe(201);
      expect(sent.body).toMatchObject({ mediaType: 'location', latitude: 41.3275, longitude: 19.8187 });

      const thread = await api.get(`/api/chat/conversations/${id}/messages`).set(bearer(user));
      const loc = thread.body.messages.find((m: { id: string }) => m.id === sent.body.id);
      expect(loc).toMatchObject({ mediaType: 'location', latitude: 41.3275, longitude: 19.8187 });

      // A location with missing coordinates is rejected.
      const bad = await api.post(`/api/chat/conversations/${id}/messages`).set(bearer(user)).send({ mediaType: 'location' });
      expect(bad.status).toBe(400);
    });

    it('forwards a message into another conversation with a Forwarded tag', async () => {
      const { user, id } = await setup('wa5');
      const { clinic: clinic2 } = await registerBusiness('wa5biz2@test.dev');
      const convo2 = await api.post('/api/chat/conversations').set(bearer(user)).send({ clinicId: clinic2.id });
      const msg = (await api.post(`/api/chat/conversations/${id}/messages`).set(bearer(user)).send({ body: 'forward me' })).body;

      const fwd = await api
        .post(`/api/chat/conversations/${id}/messages/${msg.id}/forward`)
        .set(bearer(user))
        .send({ targetConversationId: convo2.body.id });
      expect(fwd.status).toBe(201);
      expect(fwd.body).toMatchObject({ body: 'forward me', forwarded: true });

      const thread2 = await api.get(`/api/chat/conversations/${convo2.body.id}/messages`).set(bearer(user));
      expect(thread2.body.messages.some((m: { forwarded: boolean }) => m.forwarded)).toBe(true);
    });

    it('paginates older messages with a cursor', async () => {
      const { user, id } = await setup('wa6');
      for (let i = 0; i < 35; i++) {
        await api.post(`/api/chat/conversations/${id}/messages`).set(bearer(user)).send({ body: `m${i}` });
      }
      const first = await api.get(`/api/chat/conversations/${id}/messages?paginate=1`).set(bearer(user));
      expect(first.body.messages).toHaveLength(30);          // newest page
      expect(first.body.hasMore).toBe(true);
      expect(first.body.messages[29].body).toBe('m34');       // last = newest
      const older = await api.get(`/api/chat/conversations/${id}/messages?before=${first.body.nextCursor}`).set(bearer(user));
      expect(older.body.messages.length).toBe(5);             // remaining older
      expect(older.body.hasMore).toBe(false);
      expect(older.body.messages[0].body).toBe('m0');         // oldest
    });
  });
});
