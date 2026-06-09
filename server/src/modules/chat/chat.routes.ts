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
    mediaType: z.enum(['image', 'video', 'audio', 'file']).optional(),
    fileName:  z.string().max(300).optional(),
    fileSize:  z.number().int().nonnegative().optional(),
    replyToId: z.string().min(1).optional(),
  })
  .refine((d) => (d.body && d.body.trim().length > 0) || d.mediaUrl, {
    message: 'Message or media is required',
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

// Messages in a conversation (marks the clinic's messages read).
router.get('/conversations/:id/messages', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    res.json(await chatService.getMessages(req.params.id, { userId: req.userId! }));
  } catch (err) { next(err); }
});

// Send a message as the user.
router.post('/conversations/:id/messages', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { body, mediaUrl, mediaType, fileName, fileSize, replyToId } = sendSchema.parse(req.body);
    const message = await chatService.sendMessage(
      req.params.id, 'user', body ?? '', { userId: req.userId! }, { mediaUrl, mediaType, fileName, fileSize, replyToId },
    );
    res.status(201).json(message);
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
