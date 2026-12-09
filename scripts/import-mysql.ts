/**
 * Idempotent Supabase JSON -> MySQL (Prisma) import script.
 *
 * Usage (from server/ directory):
 *   npx tsx ../scripts/import-mysql.ts ../scripts/export/supabase-export.json
 */

import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const prisma = new PrismaClient();

async function main() {
  const inputArg = process.argv[2] || path.resolve(process.cwd(), '../scripts/export/supabase-export.json');
  if (!fs.existsSync(inputArg)) {
    console.error(`Snapshot file not found: ${inputArg}`);
    console.error('Run `node scripts/export-supabase.mjs` first.');
    process.exit(1);
  }

  const snapshot = JSON.parse(fs.readFileSync(inputArg, 'utf8'));
  const blogPosts = snapshot?.tables?.blog_posts ?? [];
  const subscribers = snapshot?.tables?.subscribers ?? [];
  const contactMessages = snapshot?.tables?.contact_messages ?? [];

  console.log(`Loaded snapshot from ${snapshot.exportedAt}`);

  // 1. Import blog_posts
  let postsImported = 0;
  for (const post of blogPosts) {
    const slug = String(post.slug || '').trim();
    if (!slug || !post.title) continue;

    const newsletterSent = Boolean(post.newsletter_sent);
    const newsletterSentAt = newsletterSent
      ? new Date(post.newsletter_sent_at || post.updated_at || post.created_at || Date.now())
      : null;

    await prisma.blogPost.upsert({
      where: { slug },
      update: {
        title: String(post.title),
        excerpt: String(post.excerpt || ''),
        content: String(post.content || ''),
        category: String(post.category || 'General'),
        coverImage: post.cover_image ? String(post.cover_image) : null,
        published: Boolean(post.published),
        publishedAt: post.published ? new Date(post.published_at || post.created_at || Date.now()) : null,
        newsletterSent,
        newsletterSentAt,
        views: Number(post.views || 0),
      },
      create: {
        id: post.id ? String(post.id) : undefined,
        title: String(post.title),
        slug,
        excerpt: String(post.excerpt || ''),
        content: String(post.content || ''),
        category: String(post.category || 'General'),
        coverImage: post.cover_image ? String(post.cover_image) : null,
        published: Boolean(post.published),
        publishedAt: post.published ? new Date(post.published_at || post.created_at || Date.now()) : null,
        newsletterSent,
        newsletterSentAt,
        views: Number(post.views || 0),
        createdAt: post.created_at ? new Date(post.created_at) : new Date(),
      },
    });
    postsImported++;
  }
  console.log(`  - blog_posts imported/updated: ${postsImported}`);

  // 2. Import subscribers (deduplicated case-insensitively)
  let subsImported = 0;
  const seenEmails = new Set<string>();
  for (const sub of subscribers) {
    const email = String(sub.email || '').trim().toLowerCase();
    if (!email || seenEmails.has(email)) continue;
    seenEmails.add(email);

    const active = sub.active !== false;
    await prisma.subscriber.upsert({
      where: { email },
      update: {
        active,
        confirmed: sub.confirmed !== false,
        unsubscribedAt: active ? null : new Date(),
      },
      create: {
        id: sub.id ? String(sub.id) : undefined,
        email,
        active,
        confirmed: sub.confirmed !== false,
        subscribedAt: sub.created_at ? new Date(sub.created_at) : new Date(),
        createdAt: sub.created_at ? new Date(sub.created_at) : new Date(),
      },
    });
    subsImported++;
  }
  console.log(`  - subscribers imported/updated: ${subsImported}`);

  // 3. Import contact_messages
  let contactsImported = 0;
  for (const msg of contactMessages) {
    if (!msg.email || !msg.message) continue;
    const id = msg.id ? String(msg.id) : undefined;
    if (id) {
      await prisma.contactMessage.upsert({
        where: { id },
        update: {},
        create: {
          id,
          name: String(msg.name || 'Anonymous').slice(0, 150),
          email: String(msg.email).trim().toLowerCase().slice(0, 255),
          message: String(msg.message),
          emailNotified: true,
          createdAt: msg.created_at ? new Date(msg.created_at) : new Date(),
        },
      });
    } else {
      await prisma.contactMessage.create({
        data: {
          name: String(msg.name || 'Anonymous').slice(0, 150),
          email: String(msg.email).trim().toLowerCase().slice(0, 255),
          message: String(msg.message),
          emailNotified: true,
          createdAt: msg.created_at ? new Date(msg.created_at) : new Date(),
        },
      });
    }
    contactsImported++;
  }
  console.log(`  - contact_messages imported: ${contactsImported}`);
  console.log('\nMySQL import completed successfully.');
}

main()
  .catch((err) => {
    console.error('Import failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
