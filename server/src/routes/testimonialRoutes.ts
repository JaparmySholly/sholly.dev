import { Router } from 'express';
import * as testimonialController from '../controllers/testimonialController';
import {
  adminLimiter,
  requireAdminSecret,
  testimonialLimiter,
} from '../middleware/security';

const router = Router();

// Public endpoints (approved only for GET; always pending for POST)
router.get('/', testimonialController.getPublicTestimonials);
router.post('/', testimonialLimiter, testimonialController.postTestimonial);

// Protected admin moderation endpoints
router.get(
  '/admin/all',
  adminLimiter,
  requireAdminSecret,
  testimonialController.getAllTestimonialsAdmin
);
router.patch(
  '/admin/:id/status',
  adminLimiter,
  requireAdminSecret,
  testimonialController.patchTestimonialStatusAdmin
);
router.put(
  '/admin/:id',
  adminLimiter,
  requireAdminSecret,
  testimonialController.putTestimonialAdmin
);
router.delete(
  '/admin/:id',
  adminLimiter,
  requireAdminSecret,
  testimonialController.deleteTestimonialAdmin
);

export default router;
