import { Router } from 'express';
import { env } from '../config/env';
import {
  adminLimiter,
  adminLoginLimiter,
  adminSessionLimiter,
  requireAdminSecret,
} from '../middleware/security';
import {
  ADMIN_CSRF_COOKIE,
  ADMIN_SESSION_COOKIE,
  SESSION_TTL_MS,
  createAdminSession,
  getActiveAdminSession,
  revokeAdminSession,
  verifyAdminCredentials,
} from '../utils/adminAuth';
import { adminLoginSchema } from '../validation/schemas';

const router = Router();

function cookieOptions(httpOnly: boolean, path: string) {
  return {
    httpOnly,
    secure: env.isProduction,
    sameSite: 'lax' as const,
    path,
    maxAge: SESSION_TTL_MS,
  };
}

router.post('/login', adminLoginLimiter, async (req, res, next) => {
  try {
    if (!env.adminEmail || !env.adminPasswordHash) {
      res.status(503).json({
        error: 'Admin email/password authentication is not configured on the server.',
      });
      return;
    }

    const { email, password } = adminLoginSchema.parse(req.body);
    const valid = await verifyAdminCredentials(email, password);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    const { session, cookieValue } = createAdminSession(email);

    res.cookie(ADMIN_SESSION_COOKIE, cookieValue, cookieOptions(true, '/api'));
    res.cookie(ADMIN_CSRF_COOKIE, session.csrfToken, cookieOptions(false, '/'));

    res.json({
      authenticated: true,
      email: session.email,
      csrfToken: session.csrfToken,
      expiresAt: session.expiresAt,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', adminLimiter, requireAdminSecret, (req, res) => {
  const sessionCookie = (req.cookies as Record<string, string> | undefined)?.[ADMIN_SESSION_COOKIE];
  revokeAdminSession(sessionCookie);

  res.clearCookie(ADMIN_SESSION_COOKIE, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/api',
  });
  res.clearCookie(ADMIN_CSRF_COOKIE, {
    httpOnly: false,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/',
  });

  res.json({ authenticated: false, message: 'Signed out successfully.' });
});

router.get('/session', adminSessionLimiter, (req, res) => {
  const sessionCookie = (req.cookies as Record<string, string> | undefined)?.[ADMIN_SESSION_COOKIE];
  const session = getActiveAdminSession(sessionCookie);
  if (!session) {
    res.status(401).json({ authenticated: false, error: 'Not authenticated.' });
    return;
  }

  res.json({
    authenticated: true,
    email: session.email,
    csrfToken: session.csrfToken,
    expiresAt: session.expiresAt,
  });
});

router.get('/verify', adminSessionLimiter, requireAdminSecret, (_req, res) => {
  res.json({ authenticated: true });
});

export default router;
