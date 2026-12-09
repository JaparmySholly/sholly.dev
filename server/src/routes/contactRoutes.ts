import { Router } from 'express';
import * as contactController from '../controllers/contactController';
import { adminLimiter, contactLimiter, requireAdminSecret } from '../middleware/security';

const router = Router();

router.get('/captcha', contactController.getCaptcha);
router.post('/', contactLimiter, contactController.postContact);

// Protected admin contact messages management
router.get(
  '/admin/messages',
  adminLimiter,
  requireAdminSecret,
  contactController.getContactMessagesAdmin
);
router.delete(
  '/admin/messages/:id',
  adminLimiter,
  requireAdminSecret,
  contactController.removeContactMessageAdmin
);

export default router;
