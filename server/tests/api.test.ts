import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createCaptchaChallenge, verifyCaptchaAnswer } from '../src/utils/captcha';
import {
  calculateReadingTime,
  escapeHtml,
  generateSlug,
  normalizeEmail,
} from '../src/utils/sanitize';
import { createApp } from '../src/app';

describe('CAPTCHA Utility', () => {
  it('generates a solvable math challenge and verifies the right answer once', () => {
    const challenge = createCaptchaChallenge();
    assert.ok(challenge.question.includes('+') || challenge.question.includes('-'));
    assert.ok(challenge.token.includes('.'));

    const [aStr, op, bStr] = challenge.question.split(' ');
    const expected = op === '+' ? Number(aStr) + Number(bStr) : Number(aStr) - Number(bStr);

    const wrong = verifyCaptchaAnswer(challenge.token, expected + 1);
    assert.equal(wrong.valid, false);

    const ok = verifyCaptchaAnswer(challenge.token, expected);
    assert.equal(ok.valid, true);

    // Replay protection
    const replay = verifyCaptchaAnswer(challenge.token, expected);
    assert.equal(replay.valid, false);
  });

  it('rejects tampered tokens', () => {
    const challenge = createCaptchaChallenge();
    const tampered = `${challenge.token}x`;
    const result = verifyCaptchaAnswer(tampered, 10);
    assert.equal(result.valid, false);
  });
});

describe('Sanitization Utilities', () => {
  it('escapes HTML safely', () => {
    assert.equal(escapeHtml('<script>"alert"</script>'), '&lt;script&gt;&quot;alert&quot;&lt;/script&gt;');
  });

  it('normalizes email case-insensitively', () => {
    assert.equal(normalizeEmail('  User.Name@Example.COM '), 'user.name@example.com');
  });

  it('generates clean URL slugs and reading times', () => {
    assert.equal(generateSlug('AI Malware Detection: 2025!'), 'ai-malware-detection-2025');
    assert.equal(calculateReadingTime('word '.repeat(450)), 3);
  });
});

describe('Express REST API', () => {
  it('serves health, captcha, projects, and enforces auth & validation', async () => {
    const app = createApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;

    try {
      // 1. Health check
      const healthRes = await fetch(`${base}/api/health`);
      assert.equal(healthRes.status, 200);
      const healthBody = (await healthRes.json()) as { status: string };
      assert.equal(healthBody.status, 'ok');

      // 2. CAPTCHA challenge endpoint
      const captchaRes = await fetch(`${base}/api/contact/captcha`);
      assert.equal(captchaRes.status, 200);
      const captchaBody = (await captchaRes.json()) as { question: string; token: string };
      assert.ok(captchaBody.question);
      assert.ok(captchaBody.token);

      // 3. Portfolio projects endpoint (falls back gracefully if MySQL is not running locally)
      const projRes = await fetch(`${base}/api/portfolio/projects`);
      assert.equal(projRes.status, 200);
      const projBody = (await projRes.json()) as { projects: unknown[] };
      assert.ok(Array.isArray(projBody.projects) && projBody.projects.length >= 3);

      // 4. Contact validation rejects missing CAPTCHA
      const badContactRes = await fetch(`${base}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Test User', email: 'test@example.com', message: 'Hello world testing' }),
      });
      assert.equal(badContactRes.status, 400);

      // 5. Newsletter send rejects missing/wrong secret
      const unauthSendRes = await fetch(`${base}/api/newsletter/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: 'test-post' }),
      });
      assert.ok(unauthSendRes.status === 401 || unauthSendRes.status === 503);

      // 6. Admin blog create rejects unauthorized requests
      const unauthAdminRes = await fetch(`${base}/api/blog`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Unauthorized' }),
      });
      assert.ok(unauthAdminRes.status === 401 || unauthAdminRes.status === 503);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
