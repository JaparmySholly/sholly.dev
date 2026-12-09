import crypto from 'node:crypto';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import {
  ADMIN_SESSION_COOKIE,
  getActiveAdminSession,
  verifyCsrfToken,
} from '../utils/adminAuth';

export const helmetMiddleware = helmet({
  contentSecurityPolicy: false, // Frontend Vite bundle & external cover images managed cleanly
  crossOriginEmbedderPolicy: false,
});

export const corsMiddleware = cors({
  origin(origin, callback) {
    // Allow non-browser clients (curl, server-to-server, Passenger healthchecks)
    if (!origin) return callback(null, true);
    if (env.corsOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin not allowed by CORS policy'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'x-api-secret',
    'x-admin-secret',
    'x-csrf-token',
  ],
  credentials: true,
  maxAge: 86400,
});

export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});

export const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many contact submissions. Please wait 15 minutes before trying again.' },
});

export const newsletterLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many subscription attempts. Please try again later.' },
});

export const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many administrative requests. Please wait before retrying.' },
});

export const adminSessionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many session checks. Please wait a moment.' },
});

export const adminUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many image uploads. Please wait before uploading more.' },
});

export const testimonialLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many testimonial submissions. Please try again later.' },
});

export const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many failed login attempts. Please wait 15 minutes before trying again.' },
});

export function timingSafeCompare(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function requireNewsletterSecret(req: Request, res: Response, next: NextFunction): void {
  if (!env.newsletterApiSecret) {
    res.status(503).json({ error: 'Newsletter dispatch secret is not configured.' });
    return;
  }
  const incoming = String(req.header('x-newsletter-secret') || req.header('x-api-secret') || '');
  if (!timingSafeCompare(incoming, env.newsletterApiSecret)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function requireAdminSecret(req: Request, res: Response, next: NextFunction): void {
  // 1. Primary browser authentication: HttpOnly server-side session cookie + CSRF check on mutations
  const sessionCookie = (req.cookies as Record<string, string> | undefined)?.[ADMIN_SESSION_COOKIE];
  if (sessionCookie) {
    const session = getActiveAdminSession(sessionCookie);
    if (!session) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }

    if (MUTATING_METHODS.has(req.method.toUpperCase())) {
      const csrfHeader = String(req.header('x-csrf-token') || '');
      if (!verifyCsrfToken(session, csrfHeader)) {
        res.status(403).json({ error: 'Invalid or missing CSRF token.' });
        return;
      }
    }

    next();
    return;
  }

  // 2. Optional server-to-server fallback via x-admin-secret (never used by browser UI)
  if (env.adminApiSecret) {
    const headerSecret = String(req.header('x-admin-secret') || '').trim();
    if (headerSecret && timingSafeCompare(headerSecret, env.adminApiSecret)) {
      next();
      return;
    }
  }

  res.status(401).json({ error: 'Authentication required.' });
}
