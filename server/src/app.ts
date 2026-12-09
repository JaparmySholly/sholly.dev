import express from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { env } from './config/env';
import apiRoutes from './routes';
import { listPublishedPosts } from './services/blogService';
import {
  corsMiddleware,
  generalLimiter,
  helmetMiddleware,
} from './middleware/security';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmetMiddleware);
  app.use(cookieParser());
  // Allow larger JSON payloads specifically for authenticated blog image uploads (<= 5 MB binary)
  app.use((req, res, next) => {
    if (req.path === '/api/blog/admin/upload-image') {
      return express.json({ limit: '8mb' })(req, res, next);
    }
    return express.json({ limit: '2mb' })(req, res, next);
  });
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use('/api', corsMiddleware, generalLimiter);

  // Serve validated local uploads from persistent UPLOAD_DIR on BOTH /uploads (local/legacy)
  // and /api/uploads (Namecheap Stellar Plus Passenger mount at /api)
  const uploadsStatic = express.static(env.uploadDir, {
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('Cache-Control', 'public, max-age=86400');
    },
  });
  app.use('/uploads', uploadsStatic);
  app.use('/api/uploads', uploadsStatic);

  // REST API routes
  app.use('/api', apiRoutes);

  // Dynamic XML sitemap
  app.get('/sitemap.xml', async (_req, res) => {
    const baseUrl = env.appUrl;
    const today = new Date().toISOString().split('T')[0];
    let posts: Awaited<ReturnType<typeof listPublishedPosts>> = [];
    try {
      posts = await listPublishedPosts();
    } catch {
      posts = [];
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${baseUrl}/blog</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
${posts
  .map(
    (post) => `  <url>
    <loc>${baseUrl}/blog/${post.slug}</loc>
    <lastmod>${post.updated_at.split('T')[0]}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

    res.setHeader('Content-Type', 'application/xml');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  });

  // Optional: serve compiled React SPA if client/dist exists (useful for single-app Passenger deploy)
  const clientDistPath = path.resolve(process.cwd(), '../client/dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
