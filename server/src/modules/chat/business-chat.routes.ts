import { Router } from 'express';
import { z } from 'zod';
import { requireBusinessAuth, type BusinessAuthedRequest } from '@/middleware/businessAuth';
import { chatService } from './chat.service';

const router = Router();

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
const startSchema = z.object({ userId: z.string().min(1) });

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

// Messages in a conversation (marks the customer's messages read).
router.get('/conversations/:id/messages', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    res.json(await chatService.getMessages(req.params.id, { clinicId: req.clinicId! }));
  } catch (err) { next(err); }
});

// Send a message as the business.
router.post('/conversations/:id/messages', requireBusinessAuth, async (req: BusinessAuthedRequest, res, next) => {
  try {
    const { body, mediaUrl, mediaType, fileName, fileSize, replyToId } = sendSchema.parse(req.body);
    const message = await chatService.sendMessage(
      req.params.id, 'business', body ?? '', { clinicId: req.clinicId! }, { mediaUrl, mediaType, fileName, fileSize, replyToId },
    );
    res.status(201).json(message);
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
