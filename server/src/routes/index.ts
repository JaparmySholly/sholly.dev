import { Router } from 'express';
import adminRoutes from './adminRoutes';
import blogRoutes from './blogRoutes';
import newsletterRoutes from './newsletterRoutes';
import contactRoutes from './contactRoutes';
import portfolioRoutes from './portfolioRoutes';
import testimonialRoutes from './testimonialRoutes';
import celebrationRoutes from './celebrationRoutes';
import { prisma } from '../config/database';

const router = Router();

router.get('/health', async (_req, res) => {
  let database: 'connected' | 'disconnected' = 'disconnected';
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = 'connected';
  } catch {
    database = 'disconnected';
  }

  res.json({
    status: 'ok',
    service: 'japarmysholly-portfolio-api',
    database,
    timestamp: new Date().toISOString(),
  });
});

router.use('/admin', adminRoutes);
router.use('/blog', blogRoutes);
router.use('/newsletter', newsletterRoutes);
router.use('/contact', contactRoutes);
router.use('/portfolio', portfolioRoutes);
router.use('/testimonials', testimonialRoutes);
router.use('/celebrations', celebrationRoutes);

export default router;
