import { Router } from 'express';
import * as portfolioController from '../controllers/portfolioController';
import { adminLimiter, requireAdminSecret } from '../middleware/security';

const router = Router();

router.get('/projects', portfolioController.getProjects);

// Protected admin project management
router.get('/admin/projects', adminLimiter, requireAdminSecret, portfolioController.getProjectsAdmin);
router.post('/admin/projects', adminLimiter, requireAdminSecret, portfolioController.createProjectAdmin);
router.put('/admin/projects/:id', adminLimiter, requireAdminSecret, portfolioController.updateProjectAdmin);
router.delete('/admin/projects/:id', adminLimiter, requireAdminSecret, portfolioController.deleteProjectAdmin);

export default router;
