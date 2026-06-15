import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { chatService } from './chat.service';

const router = Router();

const startSchema = z.object({ clinicId: z.string().min(1) });
const sendSchema  = z
  .object({
    body:      z.string().max(4000).optional(),
    mediaUrl:  z.string().min(1).optional(),
    mediaType: z.enum(['image', 'video', 'audio', 'file', 'location']).optional(),
    fileName:  z.string().max(300).optional(),
    fileSize:  z.number().int().nonnegative().optional(),
    latitude:  z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    replyToId: z.string().min(1).optional(),
  })
  .refine(
    (d) => (d.body && d.body.trim().length > 0) || d.mediaUrl || (d.mediaType === 'location' && d.latitude != null && d.longitude != null),
    { message: 'Message or media is required' },
  );
const reactSchema   = z.object({ emoji: z.string().max(16) });        // '' clears the reaction
const editSchema    = z.object({ body: z.string().min(1).max(4000) });
const forwardSchema = z.object({ targetConversationId: z.string().min(1) });
const starSchema    = z.object({ starred: z.boolean() });
const flagsSchema   = z.object({
  pinned:   z.boolean().optional(),
  muted:    z.boolean().optional(),
  archived: z.boolean().optional(),
  unread:   z.boolean().optional(),
});

// List the signed-in user's conversations.
router.get('/conversations', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    res.json(await chatService.listForUser(req.userId!));
  } catch (err) { next(err); }
});

// Get-or-create a conversation with a clinic.
router.post('/conversations', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { clinicId } = startSchema.parse(req.body);
    const convo = await chatService.getOrCreateConversation(req.userId!, clinicId);
    res.status(201).json({ id: convo.id, clinic: convo.clinic });
  } catch (err) { next(err); }
});

// Messages in a conversation. `?before=<id>` returns the older page (infinite
// scroll up); without it, the newest page + marks the clinic's messages read.
router.get('/conversations/:id/messages', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const before = typeof req.query.before === 'string' ? req.query.before : undefined;
    const viewer = { userId: req.userId! };
    res.json(before
      ? await chatService.getOlderMessages(req.params.id, viewer, before)
      : await chatService.getMessages(req.params.id, viewer, { paginate: req.query.paginate === '1' }));
  } catch (err) { next(err); }
});

// Search a thread's messages.
router.get('/conversations/:id/search', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    res.json(await chatService.searchMessages(req.params.id, { userId: req.userId! }, q));
  } catch (err) { next(err); }
});

// This user's starred messages in a thread.
router.get('/conversations/:id/starred', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    res.json(await chatService.getStarredMessages(req.params.id, { userId: req.userId! }));
  } catch (err) { next(err); }
});

// Send a message as the user.
router.post('/conversations/:id/messages', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { body, mediaUrl, mediaType, fileName, fileSize, latitude, longitude, replyToId } = sendSchema.parse(req.body);
    const message = await chatService.sendMessage(
      req.params.id, 'user', body ?? '', { userId: req.userId! }, { mediaUrl, mediaType, fileName, fileSize, latitude, longitude, replyToId },
    );
    res.status(201).json(message);
  } catch (err) { next(err); }
});

// React (toggle), edit, delete, forward, star — all as the user.
router.post('/conversations/:id/messages/:msgId/react', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { emoji } = reactSchema.parse(req.body);
    res.json(await chatService.reactToMessage(req.params.id, req.params.msgId, 'user', emoji, { userId: req.userId! }));
  } catch (err) { next(err); }
});

router.patch('/conversations/:id/messages/:msgId', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { body } = editSchema.parse(req.body);
    res.json(await chatService.editMessage(req.params.id, req.params.msgId, 'user', body, { userId: req.userId! }));
  } catch (err) { next(err); }
});

router.delete('/conversations/:id/messages/:msgId', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const scope = req.query.scope === 'everyone' ? 'everyone' : 'me';
    res.json(await chatService.deleteMessage(req.params.id, req.params.msgId, 'user', scope, { userId: req.userId! }));
  } catch (err) { next(err); }
});

router.post('/conversations/:id/messages/:msgId/forward', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { targetConversationId } = forwardSchema.parse(req.body);
    res.status(201).json(await chatService.forwardMessage(req.params.msgId, targetConversationId, 'user', { userId: req.userId! }));
  } catch (err) { next(err); }
});

router.post('/conversations/:id/messages/:msgId/star', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { starred } = starSchema.parse(req.body);
    res.json(await chatService.setStar(req.params.id, req.params.msgId, 'user', starred, { userId: req.userId! }));
  } catch (err) { next(err); }
});

// Conversation-list actions: set flags (pin/mute/archive/mark-unread) or clear chat.
router.patch('/conversations/:id', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const flags = flagsSchema.parse(req.body);
    res.json(await chatService.setConversationFlags(req.params.id, { userId: req.userId! }, flags));
  } catch (err) { next(err); }
});

router.delete('/conversations/:id', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    res.json(await chatService.clearConversation(req.params.id, { userId: req.userId! }));
  } catch (err) { next(err); }
});

// Block / unblock the clinic in this conversation.
router.post('/conversations/:id/block', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    await chatService.block(req.params.id, { userId: req.userId! });
    res.status(204).send();
  } catch (err) { next(err); }
});

router.delete('/conversations/:id/block', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    await chatService.unblock(req.params.id, { userId: req.userId! });
    res.status(204).send();
  } catch (err) { next(err); }
});

export default router;
