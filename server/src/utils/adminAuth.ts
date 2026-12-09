import crypto from 'node:crypto';
import argon2 from 'argon2';
import { env } from '../config/env';

export const ADMIN_SESSION_COOKIE = 'admin_session';
export const ADMIN_CSRF_COOKIE = 'admin_csrf';
export const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

export interface AdminSessionRecord {
  id: string;
  email: string;
  csrfToken: string;
  createdAt: number;
  expiresAt: number;
}

const activeSessions = new Map<string, AdminSessionRecord>();

// Precomputed dummy Argon2id hash for constant-time rejection when email doesn't match
let dummyHashPromise: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = argon2.hash('dummy-timing-equalizer-value', {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });
  }
  return dummyHashPromise;
}

// Periodically prune expired server-side sessions
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of activeSessions.entries()) {
    if (session.expiresAt <= now) {
      activeSessions.delete(id);
    }
  }
}, 10 * 60 * 1000).unref();

function getCookieSigningKey(): string {
  return crypto
    .createHash('sha256')
    .update(`${env.sessionSecret}:${env.adminEmail}:admin-cookie-v2`)
    .digest('hex');
}

function signSessionId(sessionId: string): string {
  return crypto.createHmac('sha256', getCookieSigningKey()).update(sessionId).digest('base64url');
}

export function encodeSessionCookie(sessionId: string): string {
  return `${sessionId}.${signSessionId(sessionId)}`;
}

export function decodeSessionCookie(cookieValue: string | undefined): string | null {
  if (!cookieValue || !cookieValue.includes('.')) return null;
  const parts = cookieValue.split('.');
  if (parts.length !== 2) return null;
  const [sessionId, sig] = parts;
  const expected = signSessionId(sessionId);
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  return sessionId;
}

export async function hashPasswordArgon2id(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyAdminCredentials(email: string, password: string): Promise<boolean> {
  if (!env.adminEmail || !env.adminPasswordHash) {
    return false;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailMatches =
    normalizedEmail.length === env.adminEmail.length &&
    crypto.timingSafeEqual(Buffer.from(normalizedEmail, 'utf8'), Buffer.from(env.adminEmail, 'utf8'));

  try {
    if (!emailMatches) {
      // Equalize response timing to prevent admin email enumeration
      const dummy = await getDummyHash();
      await argon2.verify(dummy, password).catch(() => false);
      return false;
    }
    return await argon2.verify(env.adminPasswordHash, password);
  } catch {
    return false;
  }
}

export function createAdminSession(email: string, ttlMs = SESSION_TTL_MS): {
  session: AdminSessionRecord;
  cookieValue: string;
} {
  const now = Date.now();
  const id = crypto.randomBytes(32).toString('base64url');
  const csrfToken = crypto.randomBytes(24).toString('base64url');
  const session: AdminSessionRecord = {
    id,
    email: email.trim().toLowerCase(),
    csrfToken,
    createdAt: now,
    expiresAt: now + ttlMs,
  };
  activeSessions.set(id, session);
  return {
    session,
    cookieValue: encodeSessionCookie(id),
  };
}

export function getActiveAdminSession(cookieValue: string | undefined): AdminSessionRecord | null {
  const sessionId = decodeSessionCookie(cookieValue);
  if (!sessionId) return null;
  const session = activeSessions.get(sessionId);
  if (!session) return null;
  if (Date.now() >= session.expiresAt) {
    activeSessions.delete(sessionId);
    return null;
  }
  return session;
}

export function revokeAdminSession(cookieValue: string | undefined): void {
  const sessionId = decodeSessionCookie(cookieValue);
  if (sessionId) {
    activeSessions.delete(sessionId);
  }
}

export function verifyCsrfToken(session: AdminSessionRecord, incomingToken: string | undefined): boolean {
  if (!incomingToken) return false;
  const a = Buffer.from(session.csrfToken, 'utf8');
  const b = Buffer.from(incomingToken.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
