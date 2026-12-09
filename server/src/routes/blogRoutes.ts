import express, { Router } from 'express';
import * as blogController from '../controllers/blogController';
import { adminLimiter, adminUploadLimiter, requireAdminSecret } from '../middleware/security';

const router = Router();

// Public blog endpoints
router.get('/', blogController.getPublishedPosts);
router.get('/categories', blogController.getCategories);
router.get('/admin/all', adminLimiter, requireAdminSecret, blogController.getAllPostsAdmin);
router.post(
  '/admin/upload-image',
  adminUploadLimiter,
  requireAdminSecret,
  express.json({ limit: '8mb' }),
  blogController.uploadBlogImageAdmin
);
router.get('/:slug', blogController.getPostBySlug);
router.post('/:slug/view', blogController.recordPostView);

// Protected admin CRUD endpoints
router.post('/', adminLimiter, requireAdminSecret, blogController.createPostAdmin);
router.put('/:id', adminLimiter, requireAdminSecret, blogController.updatePostAdmin);
router.patch('/:id', adminLimiter, requireAdminSecret, blogController.updatePostAdmin);
router.delete('/:id', adminLimiter, requireAdminSecret, blogController.deletePostAdmin);

export default router;
