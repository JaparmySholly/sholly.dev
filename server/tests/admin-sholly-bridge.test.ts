import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import adminRoutes from '../src/routes/adminRoutes';
import { ADMIN_SESSION_COOKIE, createAdminSession } from '../src/utils/adminAuth';

function startTestServer(app: express.Express): Promise<{ server: http.Server; baseUrl: string }> {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

describe('Portfolio Admin -> SHOLLY SSO bridge routes', () => {
  const bridgeSecret = 'test-portfolio-sholly-bridge-secret-over-32-chars';
  const origBridgeSecret = process.env.SHOLLY_ADMIN_BRIDGE_SECRET;
  const origShollyUrl = process.env.SHOLLY_API_BASE_URL;
  const origAdminEmail = process.env.ADMIN_EMAIL;

  let mockShollyServer: http.Server;
  let mockShollyUrl = '';
  let revokedSessionIds: string[] = [];
  let issuedPayloads: Array<{ owner_email: string; admin_session_id: string }> = [];
  let failMockSholly = false;

  beforeEach(async () => {
    revokedSessionIds = [];
    issuedPayloads = [];
    failMockSholly = false;

    const mockApp = express();
    mockApp.use(express.json());
    mockApp.post('/api/v1/auth/bridge/issue', (req, res) => {
      if (failMockSholly) {
        res.status(503).json({ detail: 'Unavailable' });
        return;
      }
      assert.ok(req.header('x-sholly-signature')?.startsWith('sha256='));
      issuedPayloads.push(req.body);
      res.json({ exchange_code: crypto.randomBytes(24).toString('base64url'), expires_in: 30 });
    });
    mockApp.post('/api/v1/auth/bridge/revoke', (req, res) => {
      if (failMockSholly) {
        res.status(503).json({ detail: 'Unavailable' });
        return;
      }
      revokedSessionIds.push(req.body.admin_session_id);
      res.json({ ok: true, revoked_sessions: 1 });
    });

    const started = await startTestServer(mockApp);
    mockShollyServer = started.server;
    mockShollyUrl = started.baseUrl;

    process.env.SHOLLY_ADMIN_BRIDGE_SECRET = bridgeSecret;
    process.env.SHOLLY_API_BASE_URL = mockShollyUrl;
    process.env.ADMIN_EMAIL = 'owner@japarmysholly.dev';
  });

  afterEach(async () => {
    await new Promise<void>((r) => mockShollyServer.close(() => r()));
    process.env.SHOLLY_ADMIN_BRIDGE_SECRET = origBridgeSecret;
    process.env.SHOLLY_API_BASE_URL = origShollyUrl;
    process.env.ADMIN_EMAIL = origAdminEmail;
  });

  it('rejects unauthenticated and CSRF-missing bridge exchange requests', async () => {
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/admin', adminRoutes);
    const { server, baseUrl } = await startTestServer(app);

    try {
      const r1 = await fetch(`${baseUrl}/api/admin/sholly-bridge/exchange`, { method: 'POST' });
      assert.equal(r1.status, 401);

      const { cookieValue } = createAdminSession('owner@japarmysholly.dev');
      const r2 = await fetch(`${baseUrl}/api/admin/sholly-bridge/exchange`, {
        method: 'POST',
        headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${cookieValue}` },
      });
      assert.equal(r2.status, 403);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  it('issues single-use code for authenticated owner and revokes on logout (even if SHOLLY fails)', async () => {
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/admin', adminRoutes);
    const { server, baseUrl } = await startTestServer(app);

    try {
      const { session, cookieValue } = createAdminSession('owner@japarmysholly.dev');

      const rEx = await fetch(`${baseUrl}/api/admin/sholly-bridge/exchange`, {
        method: 'POST',
        headers: {
          Cookie: `${ADMIN_SESSION_COOKIE}=${cookieValue}`,
          'x-csrf-token': session.csrfToken,
        },
      });
      assert.equal(rEx.status, 200);
      const exBody = (await rEx.json()) as { exchangeCode: string; expiresIn: number };
      assert.ok(exBody.exchangeCode.length >= 24);
      assert.equal(issuedPayloads.length, 1);
      assert.equal(issuedPayloads[0].owner_email, 'owner@japarmysholly.dev');
      assert.equal(issuedPayloads[0].admin_session_id, session.id);

      // Logout revokes bridged SHOLLY session
      const rOut = await fetch(`${baseUrl}/api/admin/logout`, {
        method: 'POST',
        headers: {
          Cookie: `${ADMIN_SESSION_COOKIE}=${cookieValue}`,
          'x-csrf-token': session.csrfToken,
        },
      });
      assert.equal(rOut.status, 200);
      const outBody = (await rOut.json()) as { authenticated: boolean; shollyRevoked: boolean };
      assert.equal(outBody.authenticated, false);
      assert.equal(outBody.shollyRevoked, true);
      assert.deepEqual(revokedSessionIds, [session.id]);

      // Logout still succeeds cleanly if SHOLLY backend is unavailable
      failMockSholly = true;
      const s2 = createAdminSession('owner@japarmysholly.dev');
      const rOut2 = await fetch(`${baseUrl}/api/admin/logout`, {
        method: 'POST',
        headers: {
          Cookie: `${ADMIN_SESSION_COOKIE}=${s2.cookieValue}`,
          'x-csrf-token': s2.session.csrfToken,
        },
      });
      assert.equal(rOut2.status, 200);
      const outBody2 = (await rOut2.json()) as { authenticated: boolean; shollyRevoked: boolean };
      assert.equal(outBody2.authenticated, false);
      assert.equal(outBody2.shollyRevoked, false);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });
});
