import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createCaptchaChallenge } from '../src/utils/captcha';
import { submitContactMessage, listContactMessagesAdmin, deleteContactMessageAdmin } from '../src/services/contactService';
import {
  createProjectAdmin,
  deleteProjectAdmin,
  listProjectsAdmin,
  updateProjectAdmin,
} from '../src/services/portfolioService';
import type { SendEmailInput, SendEmailResult } from '../src/services/emailService';
import { env } from '../src/config/env';
import { createApp } from '../src/app';
import {
  ADMIN_SESSION_COOKIE,
  createAdminSession,
  hashPasswordArgon2id,
} from '../src/utils/adminAuth';

describe('End-to-End Contact & Projects Admin Workflows (Mocked DB & Email)', () => {
  it('stores contact message, triggers mocked Resend notification, and supports admin listing & deletion', async () => {
    const messages = new Map<string, {
      id: string;
      name: string;
      email: string;
      message: string;
      ipHash: string | null;
      emailNotified: boolean;
      createdAt: Date;
    }>();

    const mockDb = {
      contactMessage: {
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const rec = {
            id: crypto.randomUUID(),
            name: String(data.name),
            email: String(data.email),
            message: String(data.message),
            ipHash: (data.ipHash as string | null) ?? null,
            emailNotified: false,
            createdAt: new Date(),
          };
          messages.set(rec.id, rec);
          return rec;
        },
        update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const cur = messages.get(where.id)!;
          const upd = { ...cur, ...data };
          messages.set(where.id, upd);
          return upd;
        },
        findMany: async () => Array.from(messages.values()),
        count: async () => messages.size,
        delete: async ({ where }: { where: { id: string } }) => {
          const cur = messages.get(where.id);
          if (!cur) throw new Error('Not found');
          messages.delete(where.id);
          return cur;
        },
      },
    } as unknown as typeof import('../src/config/database').prisma;

    const sent: SendEmailInput[] = [];
    const mockSend = async (input: SendEmailInput): Promise<SendEmailResult> => {
      sent.push(input);
      return { sent: true, id: 'mock_contact_1' };
    };

    const challenge = createCaptchaChallenge();
    const [a, op, b] = challenge.question.split(' ');
    const ans = op === '+' ? Number(a) + Number(b) : Number(a) - Number(b);

    const res = await submitContactMessage(
      {
        name: 'David Mensah',
        email: 'david@example.com',
        message: 'Interested in discussing a security architecture review.',
        captchaToken: challenge.token,
        captchaAnswer: ans,
      },
      { db: mockDb, sendEmailFn: mockSend }
    );

    assert.equal(res.success, true);
    assert.equal(res.statusCode, 201);
    assert.equal(sent.length, 1);
    assert.equal(messages.get(res.id!)?.emailNotified, true);

    const adminList = await listContactMessagesAdmin({}, mockDb);
    assert.equal(adminList.messages.length, 1);
    assert.equal(adminList.messages[0].email, 'david@example.com');

    const deleted = await deleteContactMessageAdmin(res.id!, mockDb);
    assert.equal(deleted, true);
    assert.equal(messages.size, 0);
  });

  it('supports full admin Projects CRUD lifecycle', async () => {
    const projects = new Map<string, Record<string, unknown>>();
    const mockDb = {
      project: {
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const rec = { id: crypto.randomUUID(), ...data };
          projects.set(rec.id as string, rec);
          return rec;
        },
        findMany: async () => Array.from(projects.values()),
        findUnique: async ({ where }: { where: { id: string } }) => projects.get(where.id) || null,
        update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const upd = { ...projects.get(where.id), ...data };
          projects.set(where.id, upd);
          return upd;
        },
        delete: async ({ where }: { where: { id: string } }) => {
          const cur = projects.get(where.id);
          if (!cur) throw new Error('Not found');
          projects.delete(where.id);
          return cur;
        },
      },
    } as unknown as typeof import('../src/config/database').prisma;

    const created = await createProjectAdmin(
      {
        title: 'Cloud IAM Auditor',
        category: 'Cloud Security',
        description: 'Automated IAM policy privilege escalation scanner for AWS.',
        tags: ['Python', 'AWS', 'IAM'],
        link: 'https://github.com/JaparmySholly',
        github: 'https://github.com/JaparmySholly',
        architecture: 'Uses read-only STS assume-role tokens to inspect IAM policy graphs.',
        highlights: ['Detects wildcard privilege escalation paths'],
      },
      mockDb
    );
    assert.equal(created.slug, 'cloud-iam-auditor');

    const list = await listProjectsAdmin(mockDb);
    assert.equal(list.length, 1);

    const updated = await updateProjectAdmin(created.id, { category: 'DevSecOps' }, mockDb);
    assert.equal(updated?.category, 'DevSecOps');

    const removed = await deleteProjectAdmin(created.id, mockDb);
    assert.equal(removed, true);
    assert.equal(projects.size, 0);
  });
});

describe('Admin Email/Password Argon2id Auth, HttpOnly Cookie Sessions, CSRF & Logout', () => {
  it('verifies Argon2id login, HttpOnly cookie, CSRF enforcement, logout revocation, expiry, and guards', async () => {
    const prevEmail = env.adminEmail;
    const prevHash = env.adminPasswordHash;
    const prevSecret = env.adminApiSecret;

    env.adminEmail = 'admin@japarmysholly.dev';
    env.adminPasswordHash = await hashPasswordArgon2id('TestStrongPass!2026');
    env.adminApiSecret = '';

    const app = createApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;

    try {
      // 1. Incorrect password -> 401
      const badPass = await fetch(`${base}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@japarmysholly.dev', password: 'WrongPassword123!' }),
      });
      assert.equal(badPass.status, 401);

      // 2. Incorrect email -> 401
      const badEmail = await fetch(`${base}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'wrong@example.com', password: 'TestStrongPass!2026' }),
      });
      assert.equal(badEmail.status, 401);

      // 3. Valid email + Argon2id password -> 200 + HttpOnly admin_session cookie
      const okLogin = await fetch(`${base}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'Admin@JaparmySholly.dev', password: 'TestStrongPass!2026' }),
      });
      assert.equal(okLogin.status, 200);
      const loginBody = (await okLogin.json()) as {
        authenticated: boolean;
        email: string;
        csrfToken: string;
      };
      assert.equal(loginBody.authenticated, true);
      assert.equal(loginBody.email, 'admin@japarmysholly.dev');
      assert.ok(loginBody.csrfToken);

      const rawCookies = okLogin.headers.getSetCookie();
      const sessionSetCookie = rawCookies.find((c) => c.startsWith(`${ADMIN_SESSION_COOKIE}=`)) || '';
      assert.ok(sessionSetCookie.includes('HttpOnly'), 'Session cookie must be HttpOnly');
      assert.ok(sessionSetCookie.includes('SameSite=Lax'), 'Session cookie must set SameSite=Lax');
      const cookiePair = sessionSetCookie.split(';')[0];

      // 4. GET /api/admin/session & /api/admin/verify succeed with HttpOnly cookie
      const sessionRes = await fetch(`${base}/api/admin/session`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(sessionRes.status, 200);

      const verifyRes = await fetch(`${base}/api/admin/verify`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(verifyRes.status, 200);

      // 5. CSRF protection: mutating admin request WITHOUT x-csrf-token -> 403
      const csrfBlocked = await fetch(`${base}/api/admin/logout`, {
        method: 'POST',
        headers: { Cookie: cookiePair },
      });
      assert.equal(csrfBlocked.status, 403, 'Mutating request without CSRF token must return 403');

      // 6. Logout WITH valid x-csrf-token -> 200 and revokes server session
      const logoutOk = await fetch(`${base}/api/admin/logout`, {
        method: 'POST',
        headers: { Cookie: cookiePair, 'x-csrf-token': loginBody.csrfToken },
      });
      assert.equal(logoutOk.status, 200);

      // After logout, old cookie is rejected -> 401
      const afterLogout = await fetch(`${base}/api/admin/session`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(afterLogout.status, 401, 'Revoked session cookie must be rejected');

      // 7. Expired server-side session -> 401
      const expired = createAdminSession('admin@japarmysholly.dev', -1000);
      const expiredCookie = `${ADMIN_SESSION_COOKIE}=${expired.cookieValue}`;
      const verifyExpired = await fetch(`${base}/api/admin/verify`, {
        headers: { Cookie: expiredCookie },
      });
      assert.equal(verifyExpired.status, 401, 'Expired session must be rejected with 401');

      // 8. Every admin route rejects unauthenticated requests -> 401
      const protectedUrls = [
        '/api/portfolio/admin/projects',
        '/api/contact/admin/messages',
        '/api/newsletter/admin/subscribers',
        '/api/newsletter/admin/campaigns',
        '/api/blog/admin/all',
        '/api/testimonials/admin/all',
      ];
      for (const pathUrl of protectedUrls) {
        const res = await fetch(`${base}${pathUrl}`);
        assert.equal(res.status, 401, `Expected 401 for unauthenticated ${pathUrl}`);
      }

      // 9. Login rate limiter returns 429 after threshold (10 attempts)
      let hit429 = false;
      for (let i = 0; i < 12; i++) {
        const res = await fetch(`${base}/api/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'admin@japarmysholly.dev', password: 'WrongPassword123!' }),
        });
        if (res.status === 429) {
          hit429 = true;
          break;
        }
      }
      assert.equal(hit429, true, 'Admin login rate limiter must enforce HTTP 429');
    } finally {
      env.adminEmail = prevEmail;
      env.adminPasswordHash = prevHash;
      env.adminApiSecret = prevSecret;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
