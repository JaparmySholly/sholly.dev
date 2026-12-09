import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  deleteTestimonialAdmin,
  listAllTestimonialsAdmin,
  listApprovedTestimonials,
  submitTestimonial,
  updateTestimonialAdmin,
  updateTestimonialStatusAdmin,
  validateAndSaveProfileImage,
} from '../src/services/testimonialService';
import { createCaptchaChallenge } from '../src/utils/captcha';
import { testimonialSubmitSchema } from '../src/validation/schemas';
import { env } from '../src/config/env';
import { createApp } from '../src/app';

function createMockTestimonialDb() {
  const rows = new Map<string, {
    id: string;
    name: string;
    email: string;
    designation: string | null;
    organisation: string | null;
    collaborationType: string | null;
    message: string;
    rating: number | null;
    imageUrl: string | null;
    status: 'pending' | 'approved' | 'rejected';
    consentGiven: boolean;
    ipHash: string | null;
    createdAt: Date;
    updatedAt: Date;
    approvedAt: Date | null;
  }>();

  const db = {
    testimonial: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const id = crypto.randomUUID();
        const now = new Date();
        const rec = {
          id,
          name: String(data.name),
          email: String(data.email),
          designation: (data.designation as string | null) ?? null,
          organisation: (data.organisation as string | null) ?? null,
          collaborationType: (data.collaborationType as string | null) ?? null,
          message: String(data.message),
          rating: (data.rating as number | null) ?? null,
          imageUrl: (data.imageUrl as string | null) ?? null,
          status: (data.status as 'pending' | 'approved' | 'rejected') || 'pending',
          consentGiven: Boolean(data.consentGiven),
          ipHash: (data.ipHash as string | null) ?? null,
          createdAt: now,
          updatedAt: now,
          approvedAt: (data.approvedAt as Date | null) ?? null,
        };
        rows.set(id, rec);
        return rec;
      },
      findMany: async ({ where }: { where?: { status?: string } } = {}) => {
        const all = Array.from(rows.values());
        return where?.status ? all.filter((r) => r.status === where.status) : all;
      },
      findUnique: async ({ where }: { where: { id: string } }) => rows.get(where.id) || null,
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const existing = rows.get(where.id);
        if (!existing) throw new Error('Not found');
        const updated = { ...existing, ...data, updatedAt: new Date() };
        rows.set(where.id, updated);
        return updated;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const existing = rows.get(where.id);
        if (!existing) throw new Error('Not found');
        rows.delete(where.id);
        return existing;
      },
    },
  };

  return { db: db as unknown as typeof import('../src/config/database').prisma, rows };
}

function solveCaptcha() {
  const c = createCaptchaChallenge();
  const [a, op, b] = c.question.split(' ');
  const answer = op === '+' ? Number(a) + Number(b) : Number(a) - Number(b);
  return { token: c.token, answer };
}

describe('Testimonials Service: Submission, Moderation, Privacy & Image Validation', () => {
  it('stores submissions as pending, hides pending/rejected publicly, and never leaks private email', async () => {
    const { db } = createMockTestimonialDb();
    const { token, answer } = solveCaptcha();

    const submitRes = await submitTestimonial(
      {
        name: 'Sarah Okafor',
        email: 'sarah.private@example.com',
        designation: 'Operations Manager',
        organisation: 'Example Logistics Ltd',
        collaborationType: 'Web Application Development',
        message: 'Working together on our web platform was smooth, secure, and delivered on schedule.',
        rating: 5,
        consentGiven: true,
        captchaToken: token,
        captchaAnswer: answer,
      },
      { db }
    );

    assert.equal(submitRes.success, true);
    assert.equal(submitRes.statusCode, 201);
    assert.ok(submitRes.id);

    // Pending testimonial MUST NOT appear publicly
    const publicBefore = await listApprovedTestimonials({ db });
    assert.equal(publicBefore.length, 0);

    // Admin sees it with private email
    const adminAll = await listAllTestimonialsAdmin(undefined, { db });
    assert.equal(adminAll.length, 1);
    assert.equal(adminAll[0].status, 'pending');
    assert.equal(adminAll[0].email, 'sarah.private@example.com');

    // Admin approves testimonial -> now publicly visible, WITHOUT email
    const approved = await updateTestimonialStatusAdmin(submitRes.id!, 'approved', { db });
    assert.equal(approved?.status, 'approved');
    assert.ok(approved?.approvedAt);

    const publicAfter = await listApprovedTestimonials({ db });
    assert.equal(publicAfter.length, 1);
    assert.equal(publicAfter[0].name, 'Sarah Okafor');
    assert.equal('email' in publicAfter[0], false, 'Public DTO must never expose client email');

    // Admin edits wording slightly
    const edited = await updateTestimonialAdmin(
      submitRes.id!,
      { designation: 'Operations Director' },
      { db }
    );
    assert.equal(edited?.designation, 'Operations Director');

    // Admin rejects testimonial -> immediately hidden from public API
    const rejected = await updateTestimonialStatusAdmin(submitRes.id!, 'rejected', { db });
    assert.equal(rejected?.status, 'rejected');
    const publicAfterReject = await listApprovedTestimonials({ db });
    assert.equal(publicAfterReject.length, 0);

    // Admin deletes testimonial
    const deleted = await deleteTestimonialAdmin(submitRes.id!, { db });
    assert.equal(deleted, true);
    const adminAfterDelete = await listAllTestimonialsAdmin(undefined, { db });
    assert.equal(adminAfterDelete.length, 0);
  });

  it('rejects disguised non-image uploads and enforces consent & honeypot validation', () => {
    // Disguised SVG claiming to be PNG
    const fakePng = `data:image/png;base64,${Buffer.from('<svg><script>alert(1)</script></svg>').toString('base64')}`;
    const imgCheck = validateAndSaveProfileImage(fakePng);
    assert.ok(imgCheck.error);
    assert.equal(imgCheck.imageUrl, null);

    // Missing consent fails schema
    const badConsent = testimonialSubmitSchema.safeParse({
      name: 'Test User',
      email: 'test@example.com',
      message: 'This is a sufficiently long test testimonial message.',
      consentGiven: false,
      captchaToken: 'abc.defghijk',
      captchaAnswer: '5',
    });
    assert.equal(badConsent.success, false);

    // Filled honeypot fails schema
    const spamBot = testimonialSubmitSchema.safeParse({
      name: 'Bot',
      email: 'bot@example.com',
      message: 'This is a sufficiently long spam testimonial message.',
      consentGiven: true,
      captchaToken: 'abc.defghijk',
      captchaAnswer: '5',
      website: 'https://spam.example',
    });
    assert.equal(spamBot.success, false);
  });
});

describe('Testimonials HTTP Endpoints: Auth & Rate Limiting', () => {
  it('enforces admin authentication and public submission rate limiting', async () => {
    const prevAdmin = env.adminApiSecret;
    env.adminApiSecret = 'test-testimonial-admin-secret-32ch!';
    const app = createApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;

    try {
      // Unauthenticated admin routes must return 401
      const r1 = await fetch(`${base}/api/testimonials/admin/all`);
      assert.equal(r1.status, 401);

      const r2 = await fetch(`${base}/api/testimonials/admin/some-id/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-admin-secret': 'invalid' },
        body: JSON.stringify({ status: 'approved' }),
      });
      assert.equal(r2.status, 401);

      const r3 = await fetch(`${base}/api/testimonials/admin/some-id`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-admin-secret': 'invalid' },
        body: JSON.stringify({ name: 'Hijack' }),
      });
      assert.equal(r3.status, 401);

      const r4 = await fetch(`${base}/api/testimonials/admin/some-id`, {
        method: 'DELETE',
        headers: { 'x-admin-secret': 'invalid' },
      });
      assert.equal(r4.status, 401);

      // Rate limiter kicks in after 5 requests on POST /api/testimonials
      let hit429 = false;
      for (let i = 0; i < 7; i++) {
        const res = await fetch(`${base}/api/testimonials`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'A' }),
        });
        if (res.status === 429) {
          hit429 = true;
          break;
        }
      }
      assert.equal(hit429, true, 'Testimonial submission rate limiter must return HTTP 429');
    } finally {
      env.adminApiSecret = prevAdmin;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
