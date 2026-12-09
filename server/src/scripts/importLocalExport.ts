/**
 * Idempotent Production Data Importer (Local MySQL JSON Export -> Production MySQL).
 * Preserves exact IDs, slugs, timestamps, subscriber confirmation statuses, unsubscribe tokens,
 * and historical newsletterSent flags WITHOUT triggering any email sends.
 *
 * Usage on Namecheap cPanel SSH/Terminal (inside Node.js virtualenv):
 *   node dist/scripts/importLocalExport.js /home/<CPANEL_USER>/portfolio-api/local-mysql-export.json
 */
import fs from 'node:fs';
import path from 'node:path';
import '../config/env';
import { prisma } from '../config/database';

function toDateOrNull(val: string | null | undefined): Date | null {
  return val ? new Date(val) : null;
}

async function main() {
  const fileArg = process.argv[2];
  if (!fileArg) {
    console.error('Usage: node dist/scripts/importLocalExport.js <path-to-export.json>');
    process.exit(1);
  }

  const fullPath = path.resolve(fileArg);
  if (!fs.existsSync(fullPath)) {
    console.error(`Export file not found: ${fullPath}`);
    process.exit(1);
  }

  const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const data = parsed.data;

  // 1. Blog Posts (never trigger newsletter on import)
  for (const post of data.blogPosts || []) {
    await prisma.blogPost.upsert({
      where: { id: post.id },
      update: {
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        content: post.content,
        category: post.category,
        coverImage: post.coverImage,
        published: post.published,
        publishedAt: toDateOrNull(post.publishedAt),
        newsletterSent: post.newsletterSent,
        newsletterSentAt: toDateOrNull(post.newsletterSentAt),
        views: post.views,
      },
      create: {
        id: post.id,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        content: post.content,
        category: post.category,
        coverImage: post.coverImage,
        published: post.published,
        publishedAt: toDateOrNull(post.publishedAt),
        newsletterSent: post.newsletterSent,
        newsletterSentAt: toDateOrNull(post.newsletterSentAt),
        views: post.views,
        createdAt: new Date(post.createdAt),
      },
    });
  }

  // 2. Projects
  for (const proj of data.projects || []) {
    await prisma.project.upsert({
      where: { id: proj.id },
      update: {
        slug: proj.slug,
        title: proj.title,
        category: proj.category,
        description: proj.description,
        imageUrl: proj.imageUrl,
        tags: proj.tags,
        link: proj.link,
        github: proj.github,
        architecture: proj.architecture,
        strideThreats: proj.strideThreats,
        highlights: proj.highlights,
        featured: proj.featured,
        sortOrder: proj.sortOrder,
      },
      create: {
        id: proj.id,
        slug: proj.slug,
        title: proj.title,
        category: proj.category,
        description: proj.description,
        imageUrl: proj.imageUrl,
        tags: proj.tags,
        link: proj.link,
        github: proj.github,
        architecture: proj.architecture,
        strideThreats: proj.strideThreats,
        highlights: proj.highlights,
        featured: proj.featured,
        sortOrder: proj.sortOrder,
        createdAt: new Date(proj.createdAt),
      },
    });
  }

  // 3. Testimonials
  for (const t of data.testimonials || []) {
    await prisma.testimonial.upsert({
      where: { id: t.id },
      update: {
        name: t.name,
        email: t.email,
        designation: t.designation,
        organisation: t.organisation,
        collaborationType: t.collaborationType,
        message: t.message,
        rating: t.rating,
        imageUrl: t.imageUrl,
        status: t.status,
        consentGiven: t.consentGiven,
        approvedAt: toDateOrNull(t.approvedAt),
      },
      create: {
        id: t.id,
        name: t.name,
        email: t.email,
        designation: t.designation,
        organisation: t.organisation,
        collaborationType: t.collaborationType,
        message: t.message,
        rating: t.rating,
        imageUrl: t.imageUrl,
        status: t.status,
        consentGiven: t.consentGiven,
        ipHash: t.ipHash,
        approvedAt: toDateOrNull(t.approvedAt),
        createdAt: new Date(t.createdAt),
      },
    });
  }

  // 4. Subscribers (preserve exact confirmed, active, unsubscribeToken, consentAt)
  for (const s of data.subscribers || []) {
    await prisma.subscriber.upsert({
      where: { id: s.id },
      update: {
        email: s.email,
        confirmed: s.confirmed,
        active: s.active,
        unsubscribeToken: s.unsubscribeToken,
        confirmedAt: toDateOrNull(s.confirmedAt),
        consentAt: toDateOrNull(s.consentAt),
        subscribedAt: new Date(s.subscribedAt),
        unsubscribedAt: toDateOrNull(s.unsubscribedAt),
      },
      create: {
        id: s.id,
        email: s.email,
        confirmed: s.confirmed,
        active: s.active,
        confirmationTokenHash: s.confirmationTokenHash,
        confirmationExpiresAt: toDateOrNull(s.confirmationExpiresAt),
        unsubscribeToken: s.unsubscribeToken,
        confirmedAt: toDateOrNull(s.confirmedAt),
        consentAt: toDateOrNull(s.consentAt),
        subscribedAt: new Date(s.subscribedAt),
        unsubscribedAt: toDateOrNull(s.unsubscribedAt),
        createdAt: new Date(s.createdAt),
      },
    });
  }

  // 5. Newsletter Campaigns
  for (const c of data.newsletterCampaigns || []) {
    await prisma.newsletterCampaign.upsert({
      where: { id: c.id },
      update: {
        status: c.status,
        totalRecipients: c.totalRecipients,
        startedAt: toDateOrNull(c.startedAt),
        completedAt: toDateOrNull(c.completedAt),
      },
      create: {
        id: c.id,
        blogPostId: c.blogPostId,
        type: c.type,
        title: c.title,
        subject: c.subject,
        previewText: c.previewText,
        htmlContent: c.htmlContent,
        textContent: c.textContent,
        status: c.status,
        totalRecipients: c.totalRecipients,
        startedAt: toDateOrNull(c.startedAt),
        completedAt: toDateOrNull(c.completedAt),
        createdAt: new Date(c.createdAt),
      },
    });
  }

  // 6. Newsletter Deliveries
  for (const d of data.newsletterDeliveries || []) {
    await prisma.newsletterDelivery.upsert({
      where: { id: d.id },
      update: {
        status: d.status,
        attempts: d.attempts,
        resendMessageId: d.resendMessageId,
        errorMessage: d.errorMessage,
        sentAt: toDateOrNull(d.sentAt),
      },
      create: {
        id: d.id,
        campaignId: d.campaignId,
        blogPostId: d.blogPostId,
        subscriberId: d.subscriberId,
        status: d.status,
        attempts: d.attempts,
        maxAttempts: d.maxAttempts,
        nextRetryAt: toDateOrNull(d.nextRetryAt),
        resendMessageId: d.resendMessageId,
        errorMessage: d.errorMessage,
        queuedAt: new Date(d.queuedAt),
        sentAt: toDateOrNull(d.sentAt),
      },
    });
  }

  // 7. Contact Messages
  for (const m of data.contactMessages || []) {
    await prisma.contactMessage.upsert({
      where: { id: m.id },
      update: { emailNotified: m.emailNotified },
      create: {
        id: m.id,
        name: m.name,
        email: m.email,
        message: m.message,
        ipHash: m.ipHash,
        emailNotified: m.emailNotified,
        createdAt: new Date(m.createdAt),
      },
    });
  }

  // Verify destination counts vs source counts
  const destCounts = {
    blogPosts: await prisma.blogPost.count(),
    projects: await prisma.project.count(),
    testimonials: await prisma.testimonial.count(),
    subscribers: await prisma.subscriber.count(),
    newsletterCampaigns: await prisma.newsletterCampaign.count(),
    newsletterDeliveries: await prisma.newsletterDelivery.count(),
    contactMessages: await prisma.contactMessage.count(),
  };

  console.log(
    JSON.stringify(
      {
        status: 'import_complete',
        sourceCounts: parsed.counts,
        destinationCounts: destCounts,
      },
      null,
      2
    )
  );
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err instanceof Error ? err.message : String(err));
  await prisma.$disconnect();
  process.exit(1);
});
