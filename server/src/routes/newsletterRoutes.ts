import { Router } from 'express';
import * as newsletterController from '../controllers/newsletterController';
import {
  adminLimiter,
  newsletterLimiter,
  requireAdminSecret,
  requireNewsletterSecret,
} from '../middleware/security';

const router = Router();

// Public subscription, double opt-in confirmation & secure unsubscribe (incl. RFC 8058 One-Click POST)
router.post('/subscribe', newsletterLimiter, newsletterController.subscribe);
router.get('/confirm', newsletterLimiter, newsletterController.confirmSubscription);
router.post('/confirm', newsletterLimiter, newsletterController.confirmSubscription);
router.post('/unsubscribe', newsletterLimiter, newsletterController.unsubscribe);
router.get('/unsubscribe', newsletterLimiter, newsletterController.unsubscribe);

// Server-to-server / cPanel Cron endpoints (protected by NEWSLETTER_API_SECRET)
router.post('/send', requireNewsletterSecret, newsletterController.sendNewsletter);
router.post('/process-queue', requireNewsletterSecret, newsletterController.processQueueCron);

// Protected admin subscriber & campaign management
router.get(
  '/admin/subscribers',
  adminLimiter,
  requireAdminSecret,
  newsletterController.getSubscribersAdmin
);
router.patch(
  '/admin/subscribers/:id',
  adminLimiter,
  requireAdminSecret,
  newsletterController.patchSubscriberAdmin
);
router.delete(
  '/admin/subscribers/:id',
  adminLimiter,
  requireAdminSecret,
  newsletterController.removeSubscriberAdmin
);
router.get(
  '/admin/campaigns',
  adminLimiter,
  requireAdminSecret,
  newsletterController.getCampaignsAdmin
);
router.post(
  '/admin/campaigns',
  adminLimiter,
  requireAdminSecret,
  newsletterController.createManualCampaignAdmin
);
router.get(
  '/admin/campaigns/:campaignId/preview',
  adminLimiter,
  requireAdminSecret,
  newsletterController.previewCampaignAdmin
);
router.post(
  '/admin/campaigns/:campaignId/test',
  adminLimiter,
  requireAdminSecret,
  newsletterController.sendTestCampaignAdmin
);
router.post(
  '/admin/campaigns/:campaignId/retry',
  adminLimiter,
  requireAdminSecret,
  newsletterController.retryCampaignAdmin
);
router.post(
  '/admin/campaigns/:postId/send',
  adminLimiter,
  requireAdminSecret,
  newsletterController.triggerCampaignAdmin
);
router.post(
  '/admin/queue/process',
  adminLimiter,
  requireAdminSecret,
  newsletterController.processQueueAdmin
);
router.get(
  '/admin/email-health',
  adminLimiter,
  requireAdminSecret,
  newsletterController.getEmailHealthAdmin
);

export default router;
