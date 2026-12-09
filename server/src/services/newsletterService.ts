import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { env } from '../config/env';
import { normalizeEmail } from '../utils/sanitize';
import {
  generateManualCampaignEmail,
  generateNewsletterArticleEmail,
  generateSubscriptionConfirmationEmail,
  generateUnsubscribeConfirmationEmail,
  generateWelcomeEmail,
} from '../templates/emailTemplates';
import { sendEmail } from './emailService';

export interface SubscribeResult {
  status: 'pending_confirmation' | 'active' | 'subscribed' | 'reactivated';
  message: string;
}

export interface ConfirmResult {
  success: boolean;
  code: 'confirmed' | 'invalid' | 'expired';
  message: string;
}

export interface NewsletterDeps {
  db?: typeof prisma;
  sendEmailFn?: typeof sendEmail;
  now?: () => Date;
}

function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function buildUnsubscribeUrls(subscriber: { id: string; unsubscribeToken?: string | null }) {
  const tokenParam = subscriber.unsubscribeToken
    ? `token=${encodeURIComponent(subscriber.unsubscribeToken)}`
    : `id=${encodeURIComponent(subscriber.id)}`;
  const webUrl = `${env.appUrl}/unsubscribe?${tokenParam}`;
  const oneClickApiUrl = `${env.appUrl}/api/newsletter/unsubscribe?${tokenParam}`;
  return {
    webUrl,
    headers: {
      'List-Unsubscribe': `<${oneClickApiUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
}

export async function subscribeEmail(
  rawEmail: string,
  deps: NewsletterDeps = {}
): Promise<SubscribeResult> {
  const db = deps.db || prisma;
  const dispatchEmail = deps.sendEmailFn || sendEmail;
  const now = (deps.now || (() => new Date()))();
  const email = normalizeEmail(rawEmail);

  const existing = await db.subscriber.findUnique({
    where: { email },
  });

  if (existing && existing.active && existing.confirmed) {
    return {
      status: 'active',
      message: "You're already subscribed. You'll automatically receive future Insights in your inbox.",
    };
  }

  const rawConfirmToken = generateSecureToken(32);
  const confirmTokenHash = hashToken(rawConfirmToken);
  const confirmExpiresAt = new Date(
    now.getTime() + env.confirmationTokenTtlHours * 60 * 60 * 1000
  );
  const unsubscribeToken = existing?.unsubscribeToken || generateSecureToken(32);

  if (existing) {
    await db.subscriber.update({
      where: { id: existing.id },
      data: {
        active: true,
        confirmed: false,
        confirmationTokenHash: confirmTokenHash,
        confirmationExpiresAt: confirmExpiresAt,
        unsubscribeToken,
        consentAt: now,
        subscribedAt: now,
      },
    });
  } else {
    try {
      await db.subscriber.create({
        data: {
          email,
          active: true,
          confirmed: false,
          confirmationTokenHash: confirmTokenHash,
          confirmationExpiresAt: confirmExpiresAt,
          unsubscribeToken,
          consentAt: now,
          subscribedAt: now,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const raced = await db.subscriber.findUnique({ where: { email } });
        if (raced?.active && raced?.confirmed) {
          return {
            status: 'active',
            message:
              "You're already subscribed. You'll automatically receive future Insights in your inbox.",
          };
        }
        if (raced) {
          await db.subscriber.update({
            where: { id: raced.id },
            data: {
              active: true,
              confirmed: false,
              confirmationTokenHash: confirmTokenHash,
              confirmationExpiresAt: confirmExpiresAt,
              unsubscribeToken: raced.unsubscribeToken || unsubscribeToken,
              consentAt: now,
              subscribedAt: now,
            },
          });
        } else {
          throw err;
        }
      } else {
        throw err;
      }
    }
  }

  const confirmUrl = `${env.appUrl}/confirm-subscription?token=${encodeURIComponent(rawConfirmToken)}`;
  const rendered = generateSubscriptionConfirmationEmail({
    appUrl: env.appUrl,
    confirmUrl,
    expiresHours: env.confirmationTokenTtlHours,
  });

  const result = await dispatchEmail({
    from: `Insights by Pamilerin Ajagbe <${env.newsletterFromEmail}>`,
    to: email,
    subject: 'Confirm your subscription to Insights by Pamilerin Ajagbe',
    html: rendered.html,
    text: rendered.text,
  });

  if (!result.sent && !result.skipped) {
    console.error(`[newsletter] Confirmation email failed for ${email}: ${result.error}`);
  }

  return {
    status: 'pending_confirmation',
    message:
      'Almost there! Please check your inbox and click the confirmation link to complete your subscription.',
  };
}

export async function confirmSubscriptionByToken(
  rawToken: string,
  deps: NewsletterDeps = {}
): Promise<ConfirmResult> {
  const db = deps.db || prisma;
  const dispatchEmail = deps.sendEmailFn || sendEmail;
  const now = (deps.now || (() => new Date()))();
  const trimmed = rawToken.trim();

  if (!trimmed || trimmed.length < 16) {
    return {
      success: false,
      code: 'invalid',
      message: 'Invalid or malformed confirmation token.',
    };
  }

  const tokenHash = hashToken(trimmed);
  const subscriber = await db.subscriber.findUnique({
    where: { confirmationTokenHash: tokenHash },
  });

  if (!subscriber) {
    return {
      success: false,
      code: 'invalid',
      message: 'This confirmation link is invalid or has already been used.',
    };
  }

  if (subscriber.confirmationExpiresAt && subscriber.confirmationExpiresAt.getTime() < now.getTime()) {
    return {
      success: false,
      code: 'expired',
      message:
        'This confirmation link has expired. Please subscribe again on the website to receive a new link.',
    };
  }

  const unsubscribeToken = subscriber.unsubscribeToken || generateSecureToken(32);

  const updated = await db.subscriber.update({
    where: { id: subscriber.id },
    data: {
      confirmed: true,
      active: true,
      confirmedAt: now,
      consentAt: subscriber.consentAt || now,
      unsubscribedAt: null,
      confirmationTokenHash: null,
      confirmationExpiresAt: null,
      unsubscribeToken,
    },
  });

  const unsub = buildUnsubscribeUrls(updated);
  const welcome = generateWelcomeEmail(env.appUrl, unsub.webUrl);

  const welcomeRes = await dispatchEmail({
    from: `Insights by Pamilerin Ajagbe <${env.newsletterFromEmail}>`,
    to: updated.email,
    subject: 'Welcome to Insights by Pamilerin Ajagbe',
    html: welcome.html,
    text: welcome.text,
    headers: unsub.headers,
  });

  if (!welcomeRes.sent && !welcomeRes.skipped) {
    console.error(`[newsletter] Welcome email failed for ${updated.email}: ${welcomeRes.error}`);
  }

  return {
    success: true,
    code: 'confirmed',
    message: 'Your subscription is confirmed! Welcome to Insights by Pamilerin Ajagbe.',
  };
}

export async function unsubscribeByIdentifier(
  identifier: { token?: string; id?: string },
  deps: NewsletterDeps = {}
): Promise<{ success: boolean; message: string }> {
  const db = deps.db || prisma;
  const dispatchEmail = deps.sendEmailFn || sendEmail;
  const now = (deps.now || (() => new Date()))();

  const token = identifier.token?.trim();
  const id = identifier.id?.trim();

  const existing = token
    ? await db.subscriber.findUnique({ where: { unsubscribeToken: token } })
    : id
      ? await db.subscriber.findUnique({ where: { id } })
      : null;

  if (!existing) {
    return {
      success: false,
      message: 'Subscription record could not be found or has already been removed.',
    };
  }

  if (!existing.active) {
    return {
      success: true,
      message: 'You are already unsubscribed from future notifications.',
    };
  }

  await db.subscriber.update({
    where: { id: existing.id },
    data: {
      active: false,
      unsubscribedAt: now,
      confirmationTokenHash: null,
      confirmationExpiresAt: null,
    },
  });

  // Remove any unsent pending deliveries for this subscriber so they are never emailed
  if (db.newsletterDelivery?.deleteMany) {
    await db.newsletterDelivery.deleteMany({
      where: {
        subscriberId: existing.id,
        status: 'pending',
      },
    });
  }

  const rendered = generateUnsubscribeConfirmationEmail({ appUrl: env.appUrl });
  const confRes = await dispatchEmail({
    from: `Insights by Pamilerin Ajagbe <${env.newsletterFromEmail}>`,
    to: existing.email,
    subject: 'You have been unsubscribed — Insights by Pamilerin Ajagbe',
    html: rendered.html,
    text: rendered.text,
  });

  if (!confRes.sent && !confRes.skipped) {
    console.error(
      `[newsletter] Unsubscribe confirmation email failed for ${existing.email}: ${confRes.error}`
    );
  }

  return {
    success: true,
    message: "You have been unsubscribed successfully. You won't receive further emails.",
  };
}

export async function unsubscribeById(
  id: string,
  deps: NewsletterDeps = {}
): Promise<{ success: boolean; message: string }> {
  return unsubscribeByIdentifier({ id }, deps);
}

export interface EnqueueCampaignResult {
  created: boolean;
  skipped?: boolean;
  campaignId?: string;
  totalRecipients: number;
  message: string;
}

/**
 * Atomically creates at most ONE newsletter campaign for a newly published blog post
 * and queues pending NewsletterDelivery rows for all confirmed, active subscribers.
 */
export async function enqueueBlogPostCampaign(
  blogPostId: string,
  deps: NewsletterDeps = {}
): Promise<EnqueueCampaignResult> {
  const db = deps.db || prisma;
  const now = (deps.now || (() => new Date()))();

  const post = await db.blogPost.findUnique({ where: { id: blogPostId } });
  if (!post) {
    return { created: false, totalRecipients: 0, message: 'Blog post not found.' };
  }
  if (!post.published) {
    return {
      created: false,
      skipped: true,
      totalRecipients: 0,
      message: 'Blog post is a draft. Campaign not queued.',
    };
  }

  // Atomic guard: transition BlogPost.newsletterSent false -> true exactly once
  const lock = await db.blogPost.updateMany({
    where: { id: post.id, published: true, newsletterSent: false },
    data: { newsletterSent: true, newsletterSentAt: now },
  });

  if (lock.count === 0) {
    const existingCampaign = await db.newsletterCampaign.findUnique({
      where: { blogPostId: post.id },
      select: { id: true, totalRecipients: true },
    });
    return {
      created: false,
      skipped: true,
      campaignId: existingCampaign?.id,
      totalRecipients: existingCampaign?.totalRecipients ?? 0,
      message: 'A newsletter campaign has already been created for this article.',
    };
  }

  const eligibleSubscribers = await db.subscriber.findMany({
    where: { active: true, confirmed: true },
    select: { id: true },
  });

  // Also exclude anyone who already has a 'sent' delivery for this blogPostId (legacy safety)
  const alreadySent = await db.newsletterDelivery.findMany({
    where: { blogPostId: post.id, status: 'sent' },
    select: { subscriberId: true },
  });
  const sentSet = new Set(alreadySent.map((d) => d.subscriberId));
  const recipients = eligibleSubscribers.filter((s) => !sentSet.has(s.id));

  let campaign;
  try {
    campaign = await db.newsletterCampaign.create({
      data: {
        blogPostId: post.id,
        type: 'blog_post',
        title: post.title,
        subject: `Insights by Pamilerin Ajagbe: ${post.title}`,
        previewText: post.excerpt.slice(0, 480),
        status: recipients.length > 0 ? 'queued' : 'completed',
        totalRecipients: recipients.length,
        completedAt: recipients.length === 0 ? now : null,
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const raced = await db.newsletterCampaign.findUnique({
        where: { blogPostId: post.id },
      });
      return {
        created: false,
        skipped: true,
        campaignId: raced?.id,
        totalRecipients: raced?.totalRecipients ?? 0,
        message: 'Campaign already exists for this article.',
      };
    }
    throw err;
  }

  if (recipients.length > 0) {
    await db.newsletterDelivery.createMany({
      data: recipients.map((sub) => ({
        campaignId: campaign.id,
        blogPostId: post.id,
        subscriberId: sub.id,
        status: 'pending',
        attempts: 0,
        maxAttempts: env.newsletterMaxRetries,
        queuedAt: now,
      })),
      skipDuplicates: true,
    });
  }

  return {
    created: true,
    campaignId: campaign.id,
    totalRecipients: recipients.length,
    message:
      recipients.length > 0
        ? `Queued newsletter campaign for ${recipients.length} confirmed subscriber(s).`
        : 'Campaign recorded; no confirmed active subscribers to notify yet.',
  };
}

export async function createManualCampaign(
  input: {
    title: string;
    subject: string;
    previewText?: string;
    bodyText: string;
    ctaLabel?: string;
    ctaUrl?: string;
  },
  deps: NewsletterDeps = {}
): Promise<EnqueueCampaignResult> {
  const db = deps.db || prisma;
  const now = (deps.now || (() => new Date()))();

  const recipients = await db.subscriber.findMany({
    where: { active: true, confirmed: true },
    select: { id: true },
  });

  // Store structured payload in textContent (JSON for CTA + body) so each subscriber gets a personalised unsubscribe link
  const payload = JSON.stringify({
    bodyText: input.bodyText,
    ctaLabel: input.ctaLabel || undefined,
    ctaUrl: input.ctaUrl || undefined,
  });

  const campaign = await db.newsletterCampaign.create({
    data: {
      blogPostId: null,
      type: 'manual',
      title: input.title,
      subject: input.subject,
      previewText: (input.previewText || input.title).slice(0, 480),
      textContent: payload,
      status: recipients.length > 0 ? 'queued' : 'completed',
      totalRecipients: recipients.length,
      completedAt: recipients.length === 0 ? now : null,
    },
  });

  if (recipients.length > 0) {
    await db.newsletterDelivery.createMany({
      data: recipients.map((sub) => ({
        campaignId: campaign.id,
        blogPostId: null,
        subscriberId: sub.id,
        status: 'pending',
        attempts: 0,
        maxAttempts: env.newsletterMaxRetries,
        queuedAt: now,
      })),
      skipDuplicates: true,
    });
  }

  return {
    created: true,
    campaignId: campaign.id,
    totalRecipients: recipients.length,
    message:
      recipients.length > 0
        ? `Manual campaign queued for ${recipients.length} confirmed subscriber(s).`
        : 'Manual campaign created; no confirmed active subscribers to send to.',
  };
}

function renderCampaignEmailForSubscriber(
  campaign: {
    type: string;
    title: string;
    subject: string;
    previewText: string | null;
    textContent: string | null;
    blogPost?: {
      title: string;
      slug: string;
      excerpt: string;
      coverImage: string | null;
    } | null;
  },
  unsubscribeUrl: string
) {
  if (campaign.type === 'blog_post' && campaign.blogPost) {
    const articleUrl = `${env.appUrl}/blog/${campaign.blogPost.slug}`;
    return generateNewsletterArticleEmail({
      title: campaign.blogPost.title,
      excerpt: campaign.blogPost.excerpt,
      coverImage: campaign.blogPost.coverImage,
      articleUrl,
      unsubscribeUrl,
      appUrl: env.appUrl,
    });
  }

  let bodyText = campaign.textContent || campaign.previewText || campaign.title;
  let ctaLabel: string | undefined;
  let ctaUrl: string | undefined;

  if (campaign.textContent) {
    try {
      const parsed = JSON.parse(campaign.textContent) as {
        bodyText?: string;
        ctaLabel?: string;
        ctaUrl?: string;
      };
      if (parsed.bodyText) bodyText = parsed.bodyText;
      ctaLabel = parsed.ctaLabel;
      ctaUrl = parsed.ctaUrl;
    } catch {
      // Plain text stored directly
    }
  }

  return generateManualCampaignEmail({
    title: campaign.title,
    previewText: campaign.previewText,
    bodyText,
    ctaLabel,
    ctaUrl,
    unsubscribeUrl,
    appUrl: env.appUrl,
  });
}

export interface ProcessQueueResult {
  processed: number;
  sent: number;
  retried: number;
  failed: number;
  skippedUnsubscribed: number;
  recoveredStale: number;
  rateLimited: boolean;
  sentLastHour: number;
  hourlyLimit: number;
  remainingPending: number;
}

/**
 * Processes due pending newsletter deliveries from MySQL while strictly respecting
 * the configured hourly sending limit (Namecheap Stellar Plus 200/hr cap).
 * Safe to invoke from cPanel Cron Jobs or admin trigger; recovers cleanly after restarts.
 */
export async function processNewsletterQueue(
  options: {
    maxBatch?: number;
    campaignId?: string;
    hourlyLimit?: number;
  } = {},
  deps: NewsletterDeps = {}
): Promise<ProcessQueueResult> {
  const db = deps.db || prisma;
  const dispatchEmail = deps.sendEmailFn || sendEmail;
  const nowFn = deps.now || (() => new Date());
  const now = nowFn();
  const hourlyLimit = options.hourlyLimit ?? env.emailHourlyLimit;

  // 1. Recover stale 'processing' deliveries left behind by a Passenger restart (>10 min old)
  const staleCutoff = new Date(now.getTime() - 10 * 60 * 1000);
  const staleRecovery = await db.newsletterDelivery.updateMany({
    where: {
      status: 'processing',
      updatedAt: { lt: staleCutoff },
    },
    data: { status: 'pending' },
  });

  // 2. Enforce hourly sending budget
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const sentLastHour = await db.newsletterDelivery.count({
    where: {
      status: 'sent',
      sentAt: { gte: oneHourAgo },
    },
  });

  const remainingHourlyBudget = Math.max(0, hourlyLimit - sentLastHour);
  if (remainingHourlyBudget === 0) {
    const remainingPending = await db.newsletterDelivery.count({
      where: { status: 'pending' },
    });
    return {
      processed: 0,
      sent: 0,
      retried: 0,
      failed: 0,
      skippedUnsubscribed: 0,
      recoveredStale: staleRecovery.count,
      rateLimited: true,
      sentLastHour,
      hourlyLimit,
      remainingPending,
    };
  }

  const batchCap = Math.min(options.maxBatch ?? env.emailBatchSize, remainingHourlyBudget);

  // 3. Fetch due pending deliveries
  const dueDeliveries = await db.newsletterDelivery.findMany({
    where: {
      status: 'pending',
      ...(options.campaignId ? { campaignId: options.campaignId } : {}),
      OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
    },
    orderBy: { queuedAt: 'asc' },
    take: batchCap,
    include: {
      subscriber: true,
      campaign: {
        include: {
          blogPost: {
            select: { title: true, slug: true, excerpt: true, coverImage: true },
          },
        },
      },
      blogPost: {
        select: { title: true, slug: true, excerpt: true, coverImage: true },
      },
    },
  });

  let sent = 0;
  let retried = 0;
  let failed = 0;
  let skippedUnsubscribed = 0;
  const touchedCampaignIds = new Set<string>();

  for (const delivery of dueDeliveries) {
    // Atomic claim so overlapping cron runs cannot double-send
    const claimed = await db.newsletterDelivery.updateMany({
      where: { id: delivery.id, status: 'pending' },
      data: {
        status: 'processing',
        attempts: { increment: 1 },
      },
    });
    if (claimed.count === 0) continue;

    const currentAttempt = delivery.attempts + 1;
    if (delivery.campaignId) touchedCampaignIds.add(delivery.campaignId);

    // Never send to unsubscribed or unconfirmed subscribers
    if (!delivery.subscriber.active || !delivery.subscriber.confirmed) {
      await db.newsletterDelivery.update({
        where: { id: delivery.id },
        data: {
          status: 'failed',
          errorMessage: 'Skipped: subscriber is unsubscribed or unconfirmed.',
          nextRetryAt: null,
        },
      });
      skippedUnsubscribed++;
      continue;
    }

    const campaignData = delivery.campaign || {
      type: 'blog_post',
      title: delivery.blogPost?.title || 'New Article',
      subject: `Insights by Pamilerin Ajagbe: ${delivery.blogPost?.title || 'New Article'}`,
      previewText: delivery.blogPost?.excerpt || null,
      textContent: null,
      blogPost: delivery.blogPost,
    };

    const unsub = buildUnsubscribeUrls(delivery.subscriber);
    const rendered = renderCampaignEmailForSubscriber(campaignData, unsub.webUrl);

    const result = await dispatchEmail({
      from: `Insights by Pamilerin Ajagbe <${env.newsletterFromEmail}>`,
      to: delivery.subscriber.email,
      subject: campaignData.subject,
      html: rendered.html,
      text: rendered.text,
      headers: unsub.headers,
    });

    if (result.sent) {
      await db.newsletterDelivery.update({
        where: { id: delivery.id },
        data: {
          status: 'sent',
          resendMessageId: result.id || null,
          errorMessage: null,
          sentAt: nowFn(),
          nextRetryAt: null,
        },
      });
      sent++;
    } else if (currentAttempt < delivery.maxAttempts) {
      // Exponential backoff: 5 min, 10 min, 20 min...
      const backoffMinutes = 5 * Math.pow(2, currentAttempt - 1);
      const nextRetryAt = new Date(nowFn().getTime() + backoffMinutes * 60 * 1000);
      await db.newsletterDelivery.update({
        where: { id: delivery.id },
        data: {
          status: 'pending',
          errorMessage: result.error || (result.skipped ? 'Email transport not configured' : 'Temporary delivery failure'),
          nextRetryAt,
        },
      });
      retried++;
    } else {
      await db.newsletterDelivery.update({
        where: { id: delivery.id },
        data: {
          status: 'failed',
          errorMessage: result.error || (result.skipped ? 'Email transport not configured' : 'Max retries exceeded'),
          nextRetryAt: null,
        },
      });
      failed++;
    }
  }

  // 4. Refresh status on all touched campaigns
  for (const campaignId of touchedCampaignIds) {
    await refreshCampaignStatus(campaignId, db, nowFn());
  }

  const remainingPending = await db.newsletterDelivery.count({
    where: { status: 'pending' },
  });

  return {
    processed: sent + retried + failed + skippedUnsubscribed,
    sent,
    retried,
    failed,
    skippedUnsubscribed,
    recoveredStale: staleRecovery.count,
    rateLimited: false,
    sentLastHour: sentLastHour + sent,
    hourlyLimit,
    remainingPending,
  };
}

async function refreshCampaignStatus(
  campaignId: string,
  db: typeof prisma,
  now: Date
): Promise<void> {
  const rows = await db.newsletterDelivery.findMany({
    where: { campaignId },
    select: { status: true },
  });

  const sentCount = rows.filter((r) => r.status === 'sent').length;
  const pendingCount = rows.filter((r) => r.status === 'pending' || r.status === 'processing').length;
  const failedCount = rows.filter((r) => r.status === 'failed').length;

  let status = 'queued';
  let completedAt: Date | null = null;

  if (pendingCount > 0) {
    status = sentCount > 0 || failedCount > 0 ? 'processing' : 'queued';
  } else if (failedCount === 0) {
    status = 'completed';
    completedAt = now;
  } else if (sentCount > 0) {
    status = 'completed_with_errors';
    completedAt = now;
  } else {
    status = 'failed';
    completedAt = now;
  }

  const existing = await db.newsletterCampaign.findUnique({
    where: { id: campaignId },
    select: { startedAt: true },
  });

  await db.newsletterCampaign.update({
    where: { id: campaignId },
    data: {
      status,
      startedAt: existing?.startedAt || now,
      completedAt,
    },
  });
}

export async function retryFailedCampaignDeliveries(
  campaignId: string,
  deps: NewsletterDeps = {}
): Promise<{ found: boolean; resetCount: number }> {
  const db = deps.db || prisma;
  const campaign = await db.newsletterCampaign.findUnique({ where: { id: campaignId } });
  if (!campaign) return { found: false, resetCount: 0 };

  const res = await db.newsletterDelivery.updateMany({
    where: { campaignId, status: 'failed' },
    data: {
      status: 'pending',
      attempts: 0,
      nextRetryAt: null,
      errorMessage: null,
    },
  });

  if (res.count > 0) {
    await db.newsletterCampaign.update({
      where: { id: campaignId },
      data: { status: 'queued', completedAt: null },
    });
  }

  return { found: true, resetCount: res.count };
}

export async function previewCampaign(
  campaignId: string,
  db: typeof prisma = prisma
): Promise<{
  id: string;
  title: string;
  subject: string;
  html: string;
  text: string;
} | null> {
  const campaign = await db.newsletterCampaign.findUnique({
    where: { id: campaignId },
    include: {
      blogPost: {
        select: { title: true, slug: true, excerpt: true, coverImage: true },
      },
    },
  });
  if (!campaign) return null;

  const sampleUnsubscribeUrl = `${env.appUrl}/unsubscribe?token=preview-sample-token`;
  const rendered = renderCampaignEmailForSubscriber(campaign, sampleUnsubscribeUrl);

  return {
    id: campaign.id,
    title: campaign.title,
    subject: campaign.subject,
    html: rendered.html,
    text: rendered.text,
  };
}

export async function sendTestCampaignEmail(
  campaignId: string,
  toEmail: string,
  deps: NewsletterDeps = {}
): Promise<{ sent: boolean; message: string }> {
  const db = deps.db || prisma;
  const dispatchEmail = deps.sendEmailFn || sendEmail;

  const preview = await previewCampaign(campaignId, db);
  if (!preview) {
    return { sent: false, message: 'Campaign not found.' };
  }

  const res = await dispatchEmail({
    from: `Insights by Pamilerin Ajagbe <${env.newsletterFromEmail}>`,
    to: normalizeEmail(toEmail),
    subject: `[TEST] ${preview.subject}`,
    html: preview.html,
    text: preview.text,
  });

  if (!res.sent) {
    return {
      sent: false,
      message: res.error || (res.skipped ? 'Email transport is not configured.' : 'Failed to send test email.'),
    };
  }

  return {
    sent: true,
    message: `Test email sent to ${normalizeEmail(toEmail)}.`,
  };
}

export interface NewsletterDispatchResult {
  success: boolean;
  skipped?: boolean;
  message?: string;
  campaignId?: string;
  totalSubscribers: number;
  successfulSends: number;
  failedSends: number;
}

/**
 * High-level helper used by legacy /api/newsletter/send and manual post dispatch:
 * Enqueues the blog post campaign (or resets failed deliveries on retryFailed)
 * and processes an immediate batch within the hourly rate limit.
 */
export async function dispatchNewsletterForPost(
  identifier: {
    id?: string;
    slug?: string;
    retryFailed?: boolean;
  },
  deps: NewsletterDeps = {}
): Promise<NewsletterDispatchResult> {
  const db = deps.db || prisma;

  const post = identifier.id
    ? await db.blogPost.findUnique({ where: { id: identifier.id } })
    : identifier.slug
      ? await db.blogPost.findUnique({ where: { slug: identifier.slug } })
      : null;

  if (!post) {
    return {
      success: false,
      message: 'Blog post not found.',
      totalSubscribers: 0,
      successfulSends: 0,
      failedSends: 0,
    };
  }

  if (!post.published) {
    return {
      success: true,
      skipped: true,
      message: 'Blog post is not published. Newsletter will not be sent.',
      totalSubscribers: 0,
      successfulSends: 0,
      failedSends: 0,
    };
  }

  let campaignId: string | undefined;

  if (identifier.retryFailed) {
    const existingCampaign = await db.newsletterCampaign.findUnique({
      where: { blogPostId: post.id },
    });
    if (!existingCampaign) {
      return {
        success: true,
        skipped: true,
        message: 'No existing campaign found for this article.',
        totalSubscribers: 0,
        successfulSends: 0,
        failedSends: 0,
      };
    }
    campaignId = existingCampaign.id;
    const retryRes = await retryFailedCampaignDeliveries(campaignId, deps);
    if (retryRes.resetCount === 0) {
      return {
        success: true,
        skipped: true,
        campaignId,
        message: 'No failed deliveries to retry for this post.',
        totalSubscribers: 0,
        successfulSends: 0,
        failedSends: 0,
      };
    }
  } else {
    const enqueued = await enqueueBlogPostCampaign(post.id, deps);
    if (enqueued.skipped) {
      return {
        success: true,
        skipped: true,
        campaignId: enqueued.campaignId,
        message: enqueued.message,
        totalSubscribers: 0,
        successfulSends: 0,
        failedSends: 0,
      };
    }
    campaignId = enqueued.campaignId;
  }

  const queueRes = await processNewsletterQueue({ campaignId }, deps);

  return {
    success: true,
    campaignId,
    totalSubscribers: queueRes.processed + queueRes.remainingPending,
    successfulSends: queueRes.sent,
    failedSends: queueRes.failed + queueRes.retried,
    message: queueRes.rateLimited
      ? 'Campaign queued; hourly email limit reached and will resume automatically.'
      : `Processed ${queueRes.processed} delivery(ies) (${queueRes.sent} sent, ${queueRes.remainingPending} remaining in queue).`,
  };
}

export async function listSubscribersAdmin(
  options: {
    page?: number;
    limit?: number;
    status?: 'all' | 'confirmed' | 'pending' | 'unsubscribed';
    active?: 'true' | 'false';
    search?: string;
  } = {},
  db: typeof prisma = prisma
) {
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(50, Math.max(1, options.limit || 25));
  const where: Record<string, unknown> = {};

  if (options.status === 'confirmed') {
    where.active = true;
    where.confirmed = true;
  } else if (options.status === 'pending') {
    where.active = true;
    where.confirmed = false;
  } else if (options.status === 'unsubscribed') {
    where.active = false;
  } else if (options.active === 'true') {
    where.active = true;
  } else if (options.active === 'false') {
    where.active = false;
  }

  if (options.search?.trim()) {
    where.email = { contains: options.search.trim().toLowerCase() };
  }

  const [items, filteredTotal, totalAll, confirmedActiveCount, pendingCount, unsubscribedCount] =
    await Promise.all([
      db.subscriber.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.subscriber.count({ where }),
      db.subscriber.count(),
      db.subscriber.count({ where: { active: true, confirmed: true } }),
      db.subscriber.count({ where: { active: true, confirmed: false } }),
      db.subscriber.count({ where: { active: false } }),
    ]);

  return {
    subscribers: items.map((s) => ({
      id: s.id,
      email: s.email,
      active: s.active,
      confirmed: s.confirmed,
      status: !s.active ? 'unsubscribed' : s.confirmed ? 'confirmed' : 'pending',
      subscribedAt: s.subscribedAt.toISOString(),
      confirmedAt: s.confirmedAt ? s.confirmedAt.toISOString() : null,
      consentAt: s.consentAt ? s.consentAt.toISOString() : null,
      unsubscribedAt: s.unsubscribedAt ? s.unsubscribedAt.toISOString() : null,
      createdAt: s.createdAt.toISOString(),
    })),
    summary: {
      totalSubscribers: totalAll,
      activeSubscribers: confirmedActiveCount,
      confirmedActive: confirmedActiveCount,
      pendingConfirmation: pendingCount,
      unsubscribed: unsubscribedCount,
    },
    pagination: {
      page,
      limit,
      total: filteredTotal,
      totalPages: Math.max(1, Math.ceil(filteredTotal / limit)),
    },
  };
}

export async function updateSubscriberStatusAdmin(
  id: string,
  active: boolean,
  db: typeof prisma = prisma
) {
  const existing = await db.subscriber.findUnique({ where: { id } });
  if (!existing) return null;

  const updated = await db.subscriber.update({
    where: { id },
    data: {
      active,
      unsubscribedAt: active ? null : new Date(),
    },
  });

  return {
    id: updated.id,
    email: updated.email,
    active: updated.active,
    confirmed: updated.confirmed,
    status: !updated.active ? 'unsubscribed' : updated.confirmed ? 'confirmed' : 'pending',
    subscribedAt: updated.subscribedAt.toISOString(),
    confirmedAt: updated.confirmedAt ? updated.confirmedAt.toISOString() : null,
    consentAt: updated.consentAt ? updated.consentAt.toISOString() : null,
    unsubscribedAt: updated.unsubscribedAt ? updated.unsubscribedAt.toISOString() : null,
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function deleteSubscriberAdmin(
  id: string,
  db: typeof prisma = prisma
): Promise<boolean> {
  try {
    await db.subscriber.delete({ where: { id } });
    return true;
  } catch {
    return false;
  }
}

export async function listNewsletterCampaignsAdmin(db: typeof prisma = prisma) {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

  const [campaigns, publishedPostsWithoutCampaign, sentLastHour, totalPendingQueue] =
    await Promise.all([
      db.newsletterCampaign.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          blogPost: {
            select: { id: true, title: true, slug: true, category: true },
          },
          deliveries: {
            select: { status: true },
          },
        },
      }),
      db.blogPost.findMany({
        where: {
          published: true,
          newsletterCampaign: null,
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          slug: true,
          category: true,
          newsletterSent: true,
          publishedAt: true,
          createdAt: true,
        },
      }),
      db.newsletterDelivery.count({
        where: { status: 'sent', sentAt: { gte: oneHourAgo } },
      }),
      db.newsletterDelivery.count({
        where: { status: { in: ['pending', 'processing'] } },
      }),
    ]);

  return {
    campaigns: campaigns.map((c) => {
      const sentCount = c.deliveries.filter((d) => d.status === 'sent').length;
      const pendingCount = c.deliveries.filter(
        (d) => d.status === 'pending' || d.status === 'processing'
      ).length;
      const failedCount = c.deliveries.filter((d) => d.status === 'failed').length;
      const totalRecipients = Math.max(c.totalRecipients, c.deliveries.length);
      const progressPercent =
        totalRecipients > 0 ? Math.round((sentCount / totalRecipients) * 100) : 100;

      return {
        id: c.id,
        type: c.type,
        title: c.title,
        subject: c.subject,
        status: c.status,
        blogPostId: c.blogPostId,
        blogPost: c.blogPost
          ? {
              id: c.blogPost.id,
              title: c.blogPost.title,
              slug: c.blogPost.slug,
              category: c.blogPost.category,
            }
          : null,
        totalRecipients,
        sentCount,
        pendingCount,
        failedCount,
        progressPercent,
        createdAt: c.createdAt.toISOString(),
        startedAt: c.startedAt ? c.startedAt.toISOString() : null,
        completedAt: c.completedAt ? c.completedAt.toISOString() : null,
      };
    }),
    eligiblePosts: publishedPostsWithoutCampaign.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      category: p.category,
      newsletterSent: p.newsletterSent,
      publishedAt: (p.publishedAt || p.createdAt).toISOString(),
    })),
    queueStats: {
      sentLastHour,
      hourlyLimit: env.emailHourlyLimit,
      remainingHourlyBudget: Math.max(0, env.emailHourlyLimit - sentLastHour),
      pendingInQueue: totalPendingQueue,
      batchSize: env.emailBatchSize,
    },
  };
}
