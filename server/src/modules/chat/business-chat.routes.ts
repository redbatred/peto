import { Router } from 'express';
import { z } from 'zod';
import { requireBusinessAuth, type BusinessAuthedRequest } from '@/middleware/businessAuth';
import { chatService } from './chat.service';

const router = Router();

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
const startSchema   = z.object({ userId: z.string().min(1) });
const reactSchema   = z.object({ emoji: z.string().max(16) });
const editSchema    = z.object({ body: z.string().min(1).max(4000) });
const forwardSchema = z.object({ targetConversationId: z.string().min(1) });
const starSchema    = z.object({ starred: z.boolean() });
const flagsSchema   = z.object({
  pinned:   z.boolean().optional(),
  muted:    z.boolean().optional(),
  archived: z.boolean().optional(),
  unread:   z.boolean().optional(),
});

// Get-or-create a conversation with one of the clinic's customers.
router.post('/conversations', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { userId } = startSchema.parse(req.body);
    const convo = await chatService.getOrCreateConversation(userId, req.clinicId!);
    res.status(201).json({ id: convo.id });
  } catch (err) { next(err); }
});

// List the clinic's conversations.
router.get('/conversations', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    res.json(await chatService.listForClinic(req.clinicId!));
  } catch (err) { next(err); }
});

// Messages in a conversation. `?before=<id>` returns the older page; otherwise
// the newest page + marks the customer's messages read.
router.get('/conversations/:id/messages', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const before = typeof req.query.before === 'string' ? req.query.before : undefined;
    const viewer = { clinicId: req.clinicId! };
    res.json(before
      ? await chatService.getOlderMessages(req.params.id, viewer, before)
      : await chatService.getMessages(req.params.id, viewer, { paginate: req.query.paginate === '1' }));
  } catch (err) { next(err); }
});

router.get('/conversations/:id/search', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    res.json(await chatService.searchMessages(req.params.id, { clinicId: req.clinicId! }, q));
  } catch (err) { next(err); }
});

// This clinic's starred messages in a thread.
router.get('/conversations/:id/starred', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    res.json(await chatService.getStarredMessages(req.params.id, { clinicId: req.clinicId! }));
  } catch (err) { next(err); }
});

// Send a message as the business.
router.post('/conversations/:id/messages', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { body, mediaUrl, mediaType, fileName, fileSize, latitude, longitude, replyToId } = sendSchema.parse(req.body);
    const message = await chatService.sendMessage(
      req.params.id, 'business', body ?? '', { clinicId: req.clinicId! }, { mediaUrl, mediaType, fileName, fileSize, latitude, longitude, replyToId },
    );
    res.status(201).json(message);
  } catch (err) { next(err); }
});

const bizViewer = (req: BusinessAuthedRequest) => ({ clinicId: req.clinicId! });

router.post('/conversations/:id/messages/:msgId/react', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { emoji } = reactSchema.parse(req.body);
    res.json(await chatService.reactToMessage(req.params.id, req.params.msgId, 'business', emoji, bizViewer(req)));
  } catch (err) { next(err); }
});

router.patch('/conversations/:id/messages/:msgId', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { body } = editSchema.parse(req.body);
    res.json(await chatService.editMessage(req.params.id, req.params.msgId, 'business', body, bizViewer(req)));
  } catch (err) { next(err); }
});

router.delete('/conversations/:id/messages/:msgId', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const scope = req.query.scope === 'everyone' ? 'everyone' : 'me';
    res.json(await chatService.deleteMessage(req.params.id, req.params.msgId, 'business', scope, bizViewer(req)));
  } catch (err) { next(err); }
});

router.post('/conversations/:id/messages/:msgId/forward', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { targetConversationId } = forwardSchema.parse(req.body);
    res.status(201).json(await chatService.forwardMessage(req.params.msgId, targetConversationId, 'business', bizViewer(req)));
  } catch (err) { next(err); }
});

router.post('/conversations/:id/messages/:msgId/star', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { starred } = starSchema.parse(req.body);
    res.json(await chatService.setStar(req.params.id, req.params.msgId, 'business', starred, bizViewer(req)));
  } catch (err) { next(err); }
});

// Conversation-list actions: set flags (pin/mute/archive/mark-unread) or clear chat.
router.patch('/conversations/:id', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const flags = flagsSchema.parse(req.body);
    res.json(await chatService.setConversationFlags(req.params.id, { clinicId: req.clinicId! }, flags));
  } catch (err) { next(err); }
});

router.delete('/conversations/:id', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    res.json(await chatService.clearConversation(req.params.id, { clinicId: req.clinicId! }));
  } catch (err) { next(err); }
});

// Block / unblock the customer in this conversation.
router.post('/conversations/:id/block', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    await chatService.block(req.params.id, { clinicId: req.clinicId! });
    res.status(204).send();
  } catch (err) { next(err); }
});

router.delete('/conversations/:id/block', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    await chatService.unblock(req.params.id, { clinicId: req.clinicId! });
    res.status(204).send();
  } catch (err) { next(err); }
});

export default router;
