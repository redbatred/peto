import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '@/middleware/auth';
import { updateProfileSchema, changePasswordSchema } from './users.schemas';
import { usersService } from './users.service';
import { localeFromRequest } from '@/utils/locale';
import { audit } from '@/utils/audit';

const router = Router();

router.get('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await usersService.getProfile(req.userId!);
    res.json(user);
  } catch (err) {
    next(err);
  }
});

router.patch('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const data = updateProfileSchema.parse(req.body);
    const user = await usersService.updateProfile(req.userId!, data);
    res.json(user);
  } catch (err) {
    next(err);
  }
});

router.patch('/me/password', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const tokens = await usersService.changePassword(req.userId!, currentPassword, newPassword, localeFromRequest(req));
    void audit({ actorType: 'user', actorId: req.userId, action: 'account.password_change', targetType: 'user', targetId: req.userId, ip: req.ip });
    res.json(tokens);
  } catch (err) {
    next(err);
  }
});

router.delete('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    await usersService.deleteAccount(req.userId!);
    void audit({ actorType: 'user', actorId: req.userId, action: 'account.delete', targetType: 'user', targetId: req.userId, ip: req.ip });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
