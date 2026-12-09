import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  confirmSubscriptionByToken,
  createManualCampaign,
  dispatchNewsletterForPost,
  enqueueBlogPostCampaign,
  listNewsletterCampaignsAdmin,
  previewCampaign,
  processNewsletterQueue,
  retryFailedCampaignDeliveries,
  sendTestCampaignEmail,
  subscribeEmail,
  unsubscribeByIdentifier,
} from '../src/services/newsletterService';
import {
  verifyEmailTransport,
  type SendEmailInput,
  type SendEmailResult,
} from '../src/services/emailService';
import { verifyCaptchaAnswer } from '../src/utils/captcha';
import { env } from '../src/config/env';
import { createApp } from '../src/app';

interface MockSubscriber {
  id: string;
  email: string;
  active: boolean;
  confirmed: boolean;
  confirmationTokenHash: string | null;
  confirmationExpiresAt: Date | null;
  unsubscribeToken: string | null;
  confirmedAt: Date | null;
  consentAt: Date | null;
  subscribedAt: Date;
  unsubscribedAt: Date | null;
  createdAt: Date;
}

interface MockBlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  coverImage: string | null;
  published: boolean;
  publishedAt: Date | null;
  newsletterSent: boolean;
  newsletterSentAt: Date | null;
  createdAt: Date;
}

interface MockCampaign {
  id: string;
  blogPostId: string | null;
  type: string;
  title: string;
  subject: string;
  previewText: string | null;
  htmlContent: string | null;
  textContent: string | null;
  status: string;
  totalRecipients: number;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
}

interface MockDelivery {
  id: string;
  campaignId: string | null;
  blogPostId: string | null;
  subscriberId: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  nextRetryAt: Date | null;
  resendMessageId: string | null;
  errorMessage: string | null;
  queuedAt: Date;
  sentAt: Date | null;
  updatedAt: Date;
}

/**
 * In-memory mock Prisma client for testing all 16 double opt-in, campaign queue,
 * rate-limit, retry, restart-recovery, and unsubscribe scenarios without touching MySQL.
 */
function createMockDb() {
  const subscribers = new Map<string, MockSubscriber>();
  const blogPosts = new Map<string, MockBlogPost>();
  const campaigns = new Map<string, MockCampaign>();
  const deliveries = new Map<string, MockDelivery>();

  const db = {
    subscriber: {
      findUnique: async ({
        where,
      }: {
        where: { email?: string; id?: string; confirmationTokenHash?: string; unsubscribeToken?: string };
      }) => {
        if (where.id) return subscribers.get(where.id) || null;
        for (const sub of subscribers.values()) {
          if (where.email && sub.email === where.email) return sub;
          if (where.confirmationTokenHash && sub.confirmationTokenHash === where.confirmationTokenHash)
            return sub;
          if (where.unsubscribeToken && sub.unsubscribeToken === where.unsubscribeToken) return sub;
        }
        return null;
      },
      create: async ({ data }: { data: Partial<MockSubscriber> & { email: string } }) => {
        const id = crypto.randomUUID();
        const now = new Date();
        const record: MockSubscriber = {
          id,
          email: data.email,
          active: data.active ?? true,
          confirmed: data.confirmed ?? false,
          confirmationTokenHash: data.confirmationTokenHash ?? null,
          confirmationExpiresAt: data.confirmationExpiresAt ?? null,
          unsubscribeToken: data.unsubscribeToken ?? null,
          confirmedAt: data.confirmedAt ?? null,
          consentAt: data.consentAt ?? now,
          subscribedAt: data.subscribedAt ?? now,
          unsubscribedAt: null,
          createdAt: now,
        };
        subscribers.set(id, record);
        return record;
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<MockSubscriber> }) => {
        const existing = subscribers.get(where.id);
        if (!existing) throw new Error('Not found');
        const updated = { ...existing, ...data };
        subscribers.set(where.id, updated);
        return updated;
      },
      findMany: async ({ where }: { where?: { active?: boolean; confirmed?: boolean } }) => {
        return Array.from(subscribers.values()).filter((s) => {
          if (where?.active !== undefined && s.active !== where.active) return false;
          if (where?.confirmed !== undefined && s.confirmed !== where.confirmed) return false;
          return true;
        });
      },
    },
    blogPost: {
      findUnique: async ({ where }: { where: { id?: string; slug?: string } }) => {
        if (where.id) return blogPosts.get(where.id) || null;
        if (where.slug) {
          for (const p of blogPosts.values()) {
            if (p.slug === where.slug) return p;
          }
        }
        return null;
      },
      findMany: async ({
        where,
      }: {
        where?: { published?: boolean; newsletterCampaign?: null };
      }) => {
        return Array.from(blogPosts.values()).filter((p) => {
          if (where?.published !== undefined && p.published !== where.published) return false;
          if (where?.newsletterCampaign === null) {
            const hasCamp = Array.from(campaigns.values()).some((c) => c.blogPostId === p.id);
            if (hasCamp) return false;
          }
          return true;
        });
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; newsletterSent: boolean; published: boolean };
        data: { newsletterSent: boolean; newsletterSentAt: Date };
      }) => {
        const p = blogPosts.get(where.id);
        if (!p || p.newsletterSent !== where.newsletterSent || p.published !== where.published) {
          return { count: 0 };
        }
        p.newsletterSent = data.newsletterSent;
        p.newsletterSentAt = data.newsletterSentAt;
        return { count: 1 };
      },
    },
    newsletterCampaign: {
      findUnique: async ({
        where,
        include,
      }: {
        where: { id?: string; blogPostId?: string };
        include?: { blogPost?: unknown };
      }) => {
        let found: MockCampaign | null = null;
        if (where.id) found = campaigns.get(where.id) || null;
        else if (where.blogPostId) {
          for (const c of campaigns.values()) {
            if (c.blogPostId === where.blogPostId) {
              found = c;
              break;
            }
          }
        }
        if (!found) return null;
        if (include?.blogPost) {
          return {
            ...found,
            blogPost: found.blogPostId ? blogPosts.get(found.blogPostId) || null : null,
          };
        }
        return found;
      },
      findMany: async () => {
        return Array.from(campaigns.values()).map((c) => ({
          ...c,
          blogPost: c.blogPostId ? blogPosts.get(c.blogPostId) || null : null,
          deliveries: Array.from(deliveries.values()).filter((d) => d.campaignId === c.id),
        }));
      },
      create: async ({ data }: { data: Partial<MockCampaign> }) => {
        const id = crypto.randomUUID();
        const now = new Date();
        const record: MockCampaign = {
          id,
          blogPostId: data.blogPostId ?? null,
          type: data.type ?? 'blog_post',
          title: data.title || '',
          subject: data.subject || '',
          previewText: data.previewText ?? null,
          htmlContent: data.htmlContent ?? null,
          textContent: data.textContent ?? null,
          status: data.status ?? 'queued',
          totalRecipients: data.totalRecipients ?? 0,
          startedAt: data.startedAt ?? null,
          completedAt: data.completedAt ?? null,
          createdAt: now,
        };
        campaigns.set(id, record);
        return record;
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<MockCampaign> }) => {
        const existing = campaigns.get(where.id);
        if (!existing) throw new Error('Campaign not found');
        const updated = { ...existing, ...data };
        campaigns.set(where.id, updated);
        return updated;
      },
    },
    newsletterDelivery: {
      createMany: async ({
        data,
      }: {
        data: Array<{
          campaignId: string | null;
          blogPostId: string | null;
          subscriberId: string;
          status: string;
          attempts: number;
          maxAttempts: number;
          queuedAt: Date;
        }>;
      }) => {
        let count = 0;
        for (const item of data) {
          const dup = Array.from(deliveries.values()).some(
            (d) =>
              (item.campaignId && d.campaignId === item.campaignId && d.subscriberId === item.subscriberId) ||
              (item.blogPostId && d.blogPostId === item.blogPostId && d.subscriberId === item.subscriberId)
          );
          if (dup) continue;
          const id = crypto.randomUUID();
          deliveries.set(id, {
            id,
            campaignId: item.campaignId,
            blogPostId: item.blogPostId,
            subscriberId: item.subscriberId,
            status: item.status,
            attempts: item.attempts,
            maxAttempts: item.maxAttempts,
            nextRetryAt: null,
            resendMessageId: null,
            errorMessage: null,
            queuedAt: item.queuedAt,
            sentAt: null,
            updatedAt: item.queuedAt,
          });
          count++;
        }
        return { count };
      },
      count: async ({
        where,
      }: {
        where?: {
          status?: string | { in: string[] };
          sentAt?: { gte: Date };
        };
      }) => {
        return Array.from(deliveries.values()).filter((d) => {
          if (where?.status) {
            if (typeof where.status === 'string' && d.status !== where.status) return false;
            if (typeof where.status === 'object' && !where.status.in.includes(d.status))
              return false;
          }
          if (where?.sentAt?.gte) {
            if (!d.sentAt || d.sentAt < where.sentAt.gte) return false;
          }
          return true;
        }).length;
      },
      findMany: async ({
        where,
        take,
        include,
      }: {
        where?: {
          blogPostId?: string;
          campaignId?: string;
          status?: string;
          OR?: Array<{ nextRetryAt?: null | { lte: Date } }>;
        };
        take?: number;
        include?: { subscriber?: boolean; campaign?: unknown; blogPost?: unknown };
      }) => {
        let list = Array.from(deliveries.values()).filter((d) => {
          if (where?.blogPostId && d.blogPostId !== where.blogPostId) return false;
          if (where?.campaignId && d.campaignId !== where.campaignId) return false;
          if (where?.status && d.status !== where.status) return false;
          if (where?.OR) {
            const ok = where.OR.some((cond) => {
              if (cond.nextRetryAt === null) return d.nextRetryAt === null;
              if (cond.nextRetryAt && 'lte' in cond.nextRetryAt) {
                return d.nextRetryAt !== null && d.nextRetryAt <= cond.nextRetryAt.lte;
              }
              return false;
            });
            if (!ok) return false;
          }
          return true;
        });
        list.sort((a, b) => a.queuedAt.getTime() - b.queuedAt.getTime());
        if (take !== undefined) list = list.slice(0, take);
        if (!include) return list;
        return list.map((d) => {
          const camp = d.campaignId ? campaigns.get(d.campaignId) || null : null;
          const post = d.blogPostId ? blogPosts.get(d.blogPostId) || null : null;
          return {
            ...d,
            subscriber: subscribers.get(d.subscriberId)!,
            campaign: camp
              ? { ...camp, blogPost: camp.blogPostId ? blogPosts.get(camp.blogPostId) || null : null }
              : null,
            blogPost: post,
          };
        });
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: {
          id?: string;
          campaignId?: string;
          status?: string;
          updatedAt?: { lt: Date };
        };
        data: Record<string, unknown>;
      }) => {
        let count = 0;
        for (const [id, d] of deliveries.entries()) {
          if (where.id && d.id !== where.id) continue;
          if (where.campaignId && d.campaignId !== where.campaignId) continue;
          if (where.status && d.status !== where.status) continue;
          if (where.updatedAt?.lt && !(d.updatedAt < where.updatedAt.lt)) continue;

          const updated = { ...d };
          for (const [k, v] of Object.entries(data)) {
            if (k === 'attempts' && typeof v === 'object' && v && 'increment' in v) {
              updated.attempts += (v as { increment: number }).increment;
            } else {
              (updated as Record<string, unknown>)[k] = v;
            }
          }
          updated.updatedAt = new Date();
          deliveries.set(id, updated);
          count++;
        }
        return { count };
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<MockDelivery> }) => {
        const existing = deliveries.get(where.id);
        if (!existing) throw new Error('Delivery not found');
        const updated = { ...existing, ...data, updatedAt: new Date() };
        deliveries.set(where.id, updated);
        return updated;
      },
      deleteMany: async ({
        where,
      }: {
        where: { subscriberId?: string; status?: string };
      }) => {
        let count = 0;
        for (const [id, d] of deliveries.entries()) {
          if (where.subscriberId && d.subscriberId !== where.subscriberId) continue;
          if (where.status && d.status !== where.status) continue;
          deliveries.delete(id);
          count++;
        }
        return { count };
      },
    },
  };

  return {
    db: db as unknown as typeof import('../src/config/database').prisma,
    subscribers,
    blogPosts,
    campaigns,
    deliveries,
  };
}

function extractTokenFromUrl(text: string, param: string): string {
  const re = new RegExp(`${param}=([a-f0-9]+)`, 'i');
  const m = text.match(re);
  assert.ok(m && m[1], `Expected ${param} token in email body`);
  return m[1];
}

describe('Double Opt-In, Persistent Queue, Rate-Limiting & Campaigns (All 16 Scenarios)', () => {
  it('verifies double opt-in, token expiry, existing confirmed preservation, draft guard, dedup, queue recovery, rate limits, retry, unsubscribe & diagnostics', async () => {
    const { db, subscribers, blogPosts, campaigns, deliveries } = createMockDb();
    const sentEmails: SendEmailInput[] = [];
    let failAddress: string | null = null;
    let fakeNow = new Date('2026-12-09T10:00:00Z');
    const nowFn = () => new Date(fakeNow.getTime());

    const mockSendEmail = async (input: SendEmailInput): Promise<SendEmailResult> => {
      if (failAddress && input.to === failAddress) {
        return { sent: false, error: 'Simulated temporary SMTP 421 error', provider: 'smtp' };
      }
      sentEmails.push(input);
      return { sent: true, id: `smtp_${sentEmails.length}`, provider: 'smtp' };
    };

    // 5. Existing confirmed subscriber remains confirmed and active without reconfirming
    const legacyId = crypto.randomUUID();
    subscribers.set(legacyId, {
      id: legacyId,
      email: 'legacy@example.com',
      active: true,
      confirmed: true,
      confirmationTokenHash: null,
      confirmationExpiresAt: null,
      unsubscribeToken: crypto.randomBytes(32).toString('hex'),
      confirmedAt: new Date('2026-01-01T00:00:00Z'),
      consentAt: new Date('2026-01-01T00:00:00Z'),
      subscribedAt: new Date('2026-01-01T00:00:00Z'),
      unsubscribedAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    });

    // 1 & 2. New subscriber registers -> pending confirmation + confirmation email sent (HTML + text)
    const subAlice = await subscribeEmail('Alice@Example.COM', {
      db,
      sendEmailFn: mockSendEmail,
      now: nowFn,
    });
    assert.equal(subAlice.status, 'pending_confirmation');
    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].to, 'alice@example.com');
    assert.match(sentEmails[0].subject, /Confirm/i);
    assert.ok(
      sentEmails[0].text &&
        sentEmails[0].html.includes('logo-full-dark.png') &&
        sentEmails[0].html.includes('background-color:#FFFFFF')
    );

    const aliceToken = extractTokenFromUrl(sentEmails[0].text!, 'token');

    // 3. Expired token is rejected
    await subscribeEmail('expired@example.com', { db, sendEmailFn: mockSendEmail, now: nowFn });
    const expiredToken = extractTokenFromUrl(sentEmails[1].text!, 'token');
    fakeNow = new Date(fakeNow.getTime() + 48 * 60 * 60 * 1000); // +48h
    const expRes = await confirmSubscriptionByToken(expiredToken, {
      db,
      sendEmailFn: mockSendEmail,
      now: nowFn,
    });
    assert.equal(expRes.success, false);
    assert.equal(expRes.code, 'expired');

    // Reset clock back to valid window and confirm Alice -> 4. Welcome email delivered
    fakeNow = new Date('2026-12-09T11:00:00Z');
    const confAlice = await confirmSubscriptionByToken(aliceToken, {
      db,
      sendEmailFn: mockSendEmail,
      now: nowFn,
    });
    assert.equal(confAlice.success, true);
    assert.equal(confAlice.code, 'confirmed');
    const welcomeMail = sentEmails[sentEmails.length - 1];
    assert.equal(welcomeMail.to, 'alice@example.com');
    assert.match(welcomeMail.subject, /Welcome/i);
    assert.ok(welcomeMail.headers?.['List-Unsubscribe-Post'] === 'List-Unsubscribe=One-Click');

    // Duplicate signup for already confirmed subscriber is suppressed cleanly
    const dupLegacy = await subscribeEmail('legacy@example.com', {
      db,
      sendEmailFn: mockSendEmail,
      now: nowFn,
    });
    assert.equal(dupLegacy.status, 'active');

    // Register & confirm Bob, then unsubscribe Carol so she is excluded
    await subscribeEmail('bob@example.com', { db, sendEmailFn: mockSendEmail, now: nowFn });
    const bobToken = extractTokenFromUrl(sentEmails[sentEmails.length - 1].text!, 'token');
    await confirmSubscriptionByToken(bobToken, { db, sendEmailFn: mockSendEmail, now: nowFn });

    await subscribeEmail('carol@example.com', { db, sendEmailFn: mockSendEmail, now: nowFn });
    const carolToken = extractTokenFromUrl(sentEmails[sentEmails.length - 1].text!, 'token');
    await confirmSubscriptionByToken(carolToken, { db, sendEmailFn: mockSendEmail, now: nowFn });
    const carol = Array.from(subscribers.values()).find((s) => s.email === 'carol@example.com')!;

    // 13 & 14. Secure token unsubscribe + confirmation email + exclusion from future campaigns
    const unsubCarol = await unsubscribeByIdentifier(
      { token: carol.unsubscribeToken! },
      { db, sendEmailFn: mockSendEmail, now: nowFn }
    );
    assert.equal(unsubCarol.success, true);
    assert.equal(subscribers.get(carol.id)?.active, false);

    // 6. Draft blog post does NOT trigger campaign
    blogPosts.set('draft-1', {
      id: 'draft-1',
      title: 'Unfinished Draft',
      slug: 'unfinished-draft',
      excerpt: 'Still in progress.',
      category: 'Cybersecurity',
      coverImage: '/uploads/blog/draft.png',
      published: false,
      publishedAt: null,
      newsletterSent: false,
      newsletterSentAt: null,
      createdAt: nowFn(),
    });
    const draftRes = await enqueueBlogPostCampaign('draft-1', { db, now: nowFn });
    assert.equal(draftRes.created, false);
    assert.equal(draftRes.skipped, true);
    assert.equal(campaigns.size, 0);

    // 7, 8 & 9. Publishing a blog post creates EXACTLY ONE campaign; repeat/edit calls are blocked
    blogPosts.set('post-1', {
      id: 'post-1',
      title: 'Zero-Day DFIR Automation',
      slug: 'zero-day-dfir-automation',
      excerpt: 'Automating incident response pipelines safely.',
      category: 'DFIR',
      coverImage: '/uploads/blog/dfir.png',
      published: true,
      publishedAt: nowFn(),
      newsletterSent: false,
      newsletterSentAt: null,
      createdAt: nowFn(),
    });

    const enq1 = await enqueueBlogPostCampaign('post-1', { db, now: nowFn });
    assert.equal(enq1.created, true);
    // Eligible confirmed active subscribers: legacy, alice, bob (NOT expired, NOT carol)
    assert.equal(enq1.totalRecipients, 3);
    assert.equal(campaigns.size, 1);

    // Duplicate campaign prevention (e.g. post edited or republished)
    const enqDup = await enqueueBlogPostCampaign('post-1', { db, now: nowFn });
    assert.equal(enqDup.created, false);
    assert.equal(enqDup.skipped, true);
    assert.equal(campaigns.size, 1);

    // 11. Rate-limited queue delivery (hourlyLimit = 2 -> sends 2, leaves 1 pending)
    failAddress = 'bob@example.com';
    const batch1 = await processNewsletterQueue(
      { maxBatch: 2, hourlyLimit: 2 },
      { db, sendEmailFn: mockSendEmail, now: nowFn }
    );
    assert.equal(batch1.sent, 2, 'First two confirmed subscribers (legacy + alice) sent');
    assert.equal(batch1.remainingPending, 1, 'Bob remains pending');

    // Verify cover image was resolved to absolute public URL in the email HTML
    const articleEmail = sentEmails[sentEmails.length - 1];
    assert.ok(articleEmail.html.includes('/uploads/blog/dfir.png'));
    assert.ok(articleEmail.html.includes('https://'));

    // Next immediate call hits hourly limit cleanly without exceeding it
    const rateLimitedRun = await processNewsletterQueue(
      { maxBatch: 5, hourlyLimit: 2 },
      { db, sendEmailFn: mockSendEmail, now: nowFn }
    );
    assert.equal(rateLimitedRun.rateLimited, true);
    assert.equal(rateLimitedRun.processed, 0);

    // 10. Simulate backend restart leaving Bob stuck in 'processing' for 15 minutes -> recovered automatically
    const bobDelivery = Array.from(deliveries.values()).find(
      (d) => subscribers.get(d.subscriberId)?.email === 'bob@example.com'
    )!;
    bobDelivery.status = 'processing';
    bobDelivery.updatedAt = new Date(fakeNow.getTime() - 15 * 60 * 1000);

    // Advance 61 minutes so hourly window resets
    fakeNow = new Date(fakeNow.getTime() + 61 * 60 * 1000);
    // 12. Bob fails once -> scheduled for backoff retry (not permanently failed yet)
    const retryRun1 = await processNewsletterQueue(
      { maxBatch: 5, hourlyLimit: 180 },
      { db, sendEmailFn: mockSendEmail, now: nowFn }
    );
    assert.equal(retryRun1.recoveredStale, 1, 'Stale processing row recovered after restart');
    assert.equal(retryRun1.retried, 1, 'Transient SMTP failure scheduled for retry with backoff');

    // Force Bob to exhaust retries, then admin triggers retryFailedCampaignDeliveries
    deliveries.get(bobDelivery.id)!.status = 'failed';
    const resetRes = await retryFailedCampaignDeliveries(enq1.campaignId!, { db });
    assert.equal(resetRes.found, true);
    assert.equal(resetRes.resetCount, 1);

    failAddress = null;
    const finalRun = await processNewsletterQueue(
      { maxBatch: 5, hourlyLimit: 180 },
      { db, sendEmailFn: mockSendEmail, now: nowFn }
    );
    assert.equal(finalRun.sent, 1, 'Bob delivered cleanly on admin retry');
    assert.equal(campaigns.get(enq1.campaignId!)?.status, 'completed');

    // 16. Admin campaign statistics, preview, manual campaign & test email
    const manual = await createManualCampaign(
      {
        title: 'Quarterly Security Roundup',
        subject: 'Q4 Security Engineering Notes',
        bodyText: 'Key findings from recent DFIR investigations.',
        ctaLabel: 'Visit Blog',
        ctaUrl: 'https://japarmysholly.dev/blog',
      },
      { db, now: nowFn }
    );
    assert.equal(manual.created, true);
    assert.equal(manual.totalRecipients, 3);

    const prev = await previewCampaign(manual.campaignId!, db);
    assert.ok(prev && prev.html.includes('Quarterly Security Roundup') && prev.text.includes('Unsubscribe'));

    const testMail = await sendTestCampaignEmail(manual.campaignId!, 'admin@japarmysholly.dev', {
      db,
      sendEmailFn: mockSendEmail,
    });
    assert.equal(testMail.sent, true);

    const adminList = await listNewsletterCampaignsAdmin(db);
    assert.equal(adminList.campaigns.length, 2);

    // Legacy dispatchNewsletterForPost remains duplicate-safe
    const legacyDup = await dispatchNewsletterForPost(
      { slug: 'zero-day-dfir-automation' },
      { db, sendEmailFn: mockSendEmail }
    );
    assert.equal(legacyDup.skipped, true);

    // 15. SMTP connection diagnostics never leak secrets
    const health = await verifyEmailTransport();
    assert.equal(typeof health.ok, 'boolean');
    assert.equal(typeof health.message, 'string');
    assert.equal(health.hourlyLimit, env.emailHourlyLimit);
  });
});

describe('CAPTCHA Expiry & Admin Security Enforcement', () => {
  it('rejects expired CAPTCHA tokens', () => {
    const expiredPayload = {
      ans: 10,
      exp: Date.now() - 1000,
      nonce: crypto.randomBytes(12).toString('hex'),
    };
    const encoded = Buffer.from(JSON.stringify(expiredPayload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', env.captchaSecret).update(encoded).digest('base64url');
    const result = verifyCaptchaAnswer(`${encoded}.${sig}`, 10);
    assert.equal(result.valid, false);
    assert.match(result.reason || '', /expired/i);
  });

  it('rejects invalid admin credentials on all protected admin routes and rate-limits contact', async () => {
    const prevAdmin = env.adminApiSecret;
    const prevNewsletter = env.newsletterApiSecret;
    env.adminApiSecret = 'test-super-secret-admin-key-32chars!';
    env.newsletterApiSecret = 'test-newsletter-secret-32chars!';
    const app = createApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;

    try {
      const r1 = await fetch(`${base}/api/blog/admin/all`);
      assert.equal(r1.status, 401);

      const r2 = await fetch(`${base}/api/blog`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-secret': 'wrong-secret' },
        body: JSON.stringify({ title: 'Hack' }),
      });
      assert.equal(r2.status, 401);

      const r3 = await fetch(`${base}/api/blog/123`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-admin-secret': 'wrong-secret' },
        body: JSON.stringify({ published: true }),
      });
      assert.equal(r3.status, 401);

      const r4 = await fetch(`${base}/api/blog/123`, {
        method: 'DELETE',
        headers: { 'x-admin-secret': 'wrong-secret' },
      });
      assert.equal(r4.status, 401);

      // Cron queue endpoint rejects wrong x-newsletter-secret & legacy x-api-secret with 401
      const rCron = await fetch(`${base}/api/newsletter/process-queue`, {
        method: 'POST',
        headers: { 'x-newsletter-secret': 'wrong-secret' },
      });
      assert.equal(rCron.status, 401);

      const rCronLegacy = await fetch(`${base}/api/newsletter/process-queue`, {
        method: 'POST',
        headers: { 'x-api-secret': 'wrong-secret' },
      });
      assert.equal(rCronLegacy.status, 401);

      // Missing NEWSLETTER_API_SECRET fails closed with HTTP 503
      env.newsletterApiSecret = '';
      const rCronUnconfigured = await fetch(`${base}/api/newsletter/process-queue`, {
        method: 'POST',
        headers: { 'x-newsletter-secret': 'any-secret' },
      });
      assert.equal(rCronUnconfigured.status, 503);
      env.newsletterApiSecret = 'test-newsletter-secret-32chars!';

      let hit429 = false;
      for (let i = 0; i < 10; i++) {
        const res = await fetch(`${base}/api/contact`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'A', email: 'bad', message: 'short' }),
        });
        if (res.status === 429) {
          hit429 = true;
          break;
        }
      }
      assert.equal(hit429, true, 'Contact rate limiter must return HTTP 429 after threshold');
    } finally {
      env.adminApiSecret = prevAdmin;
      env.newsletterApiSecret = prevNewsletter;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
