/**
 * Idempotent Blog Migration Script (Supabase export snapshot -> Local MySQL via Prisma)
 *
 * - Downloads Supabase Storage cover & inline Markdown images to server/uploads/blog/
 * - Rewrites migrated image URLs to /uploads/blog/<filename> (self-hosted, no Supabase dependency)
 * - Inserts missing blog posts into MySQL without overwriting newer edits (update: {})
 * - Preserves UUIDs, slugs, categories, views, publication status, and original dates
 * - Marks pre-existing published posts as newsletterSent = true to prevent accidental re-sends
 * - Never prints credentials, API keys, or Supabase host URLs
 *
 * Usage (from server/ directory):
 *   node node_modules/tsx/dist/cli.mjs ../scripts/migrate-blog-posts.ts
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

const serverDir = process.cwd();
dotenv.config({ path: path.join(serverDir, '.env'), override: true });

const prisma = new PrismaClient();
const blogUploadDir = path.join(serverDir, 'uploads', 'blog');

function safeExtFromUrl(rawUrl: string, contentType: string | null): string {
  try {
    const pathname = new URL(rawUrl).pathname;
    const ext = path.extname(pathname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) return ext;
  } catch {
    // fallback to content-type
  }
  if (contentType?.includes('png')) return '.png';
  if (contentType?.includes('webp')) return '.webp';
  if (contentType?.includes('gif')) return '.gif';
  return '.jpg';
}

async function mirrorImageLocally(rawUrl: string): Promise<{ localUrl: string; downloaded: boolean; failed?: boolean }> {
  const cleanUrl = rawUrl.trim();
  if (!cleanUrl || cleanUrl.startsWith('/uploads/')) {
    return { localUrl: cleanUrl, downloaded: false };
  }

  // Only mirror external http(s) URLs (especially Supabase Storage)
  if (!/^https?:\/\//i.test(cleanUrl)) {
    return { localUrl: cleanUrl, downloaded: false };
  }

  fs.mkdirSync(blogUploadDir, { recursive: true });
  const hash = crypto.createHash('sha256').update(cleanUrl).digest('hex').slice(0, 16);

  // Check if already mirrored with any supported extension
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp', '.gif']) {
    const existingName = `blog-${hash}${ext}`;
    if (fs.existsSync(path.join(blogUploadDir, existingName))) {
      return { localUrl: `/uploads/blog/${existingName}`, downloaded: false };
    }
  }

  try {
    const res = await fetch(cleanUrl);
    if (!res.ok) {
      return { localUrl: cleanUrl, downloaded: false, failed: true };
    }
    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    if (buf.length === 0) {
      return { localUrl: cleanUrl, downloaded: false, failed: true };
    }
    const ext = safeExtFromUrl(cleanUrl, res.headers.get('content-type'));
    const filename = `blog-${hash}${ext}`;
    fs.writeFileSync(path.join(blogUploadDir, filename), buf);
    return { localUrl: `/uploads/blog/${filename}`, downloaded: true };
  } catch {
    return { localUrl: cleanUrl, downloaded: false, failed: true };
  }
}

async function main() {
  const snapshotPath = path.resolve(serverDir, '../scripts/export/supabase-export.json');
  if (!fs.existsSync(snapshotPath)) {
    console.error('Snapshot file not found. Run `node scripts/export-supabase.mjs` first.');
    process.exit(1);
  }

  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  const sourcePosts = (snapshot?.tables?.blog_posts || []) as Array<{
    id?: string;
    title: string;
    slug: string;
    excerpt?: string;
    content?: string;
    category?: string;
    cover_image?: string | null;
    published?: boolean;
    published_at?: string | null;
    newsletter_sent?: boolean;
    views?: number;
    created_at?: string;
    updated_at?: string;
  }>;

  let createdCount = 0;
  let skippedExisting = 0;
  let imagesDownloaded = 0;
  let imagesFailed = 0;
  let totalImagesMirrored = 0;

  // Match Markdown images including optional spaces like `! [alt] (url)`
  const mdImgRegex = /!\s*\[([^\]]*)\]\s*\(([^)]+)\)/g;

  for (const post of sourcePosts) {
    const slug = String(post.slug || '').trim();
    if (!slug || !post.title) continue;

    // 1. Mirror cover image locally
    let coverImage: string | null = post.cover_image ? String(post.cover_image).trim() : null;
    if (coverImage) {
      const mirrored = await mirrorImageLocally(coverImage);
      coverImage = mirrored.localUrl;
      if (mirrored.downloaded) imagesDownloaded++;
      if (mirrored.failed) imagesFailed++;
      else totalImagesMirrored++;
    }

    // 2. Mirror inline Markdown images locally while preserving exact formatting
    let content = String(post.content || '');
    const matches = Array.from(content.matchAll(mdImgRegex));
    for (const match of matches) {
      const fullMatch = match[0];
      const alt = match[1];
      const origUrl = match[2].trim();
      const mirrored = await mirrorImageLocally(origUrl);
      if (mirrored.downloaded) imagesDownloaded++;
      if (mirrored.failed) imagesFailed++;
      else totalImagesMirrored++;
      content = content.replace(fullMatch, `![${alt}](${mirrored.localUrl})`);
    }

    // 3. Idempotent insert-if-missing (never overwrites newer edits in MySQL)
    const existing = await prisma.blogPost.findUnique({ where: { slug } });
    if (existing) {
      skippedExisting++;
      continue;
    }

    const published = Boolean(post.published);
    const createdAt = post.created_at ? new Date(post.created_at) : new Date();
    const publishedAt = published
      ? new Date(post.published_at || post.created_at || Date.now())
      : null;

    await prisma.blogPost.create({
      data: {
        id: post.id ? String(post.id) : undefined,
        title: String(post.title),
        slug,
        excerpt: String(post.excerpt || ''),
        content,
        category: String(post.category || 'General'),
        coverImage,
        published,
        publishedAt,
        // Mark pre-existing published articles as already sent so newsletter isn't re-blasted
        newsletterSent: published ? true : Boolean(post.newsletter_sent),
        newsletterSentAt: published ? publishedAt : null,
        views: Number(post.views || 0),
        createdAt,
      },
    });
    createdCount++;
  }

  // Verification queries against local MySQL
  const allDbPosts = await prisma.blogPost.findMany({
    select: {
      id: true,
      slug: true,
      title: true,
      category: true,
      published: true,
      coverImage: true,
      views: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const publishedCount = allDbPosts.filter((p) => p.published).length;
  const draftCount = allDbPosts.length - publishedCount;
  const uniqueSlugs = new Set(allDbPosts.map((p) => p.slug)).size;

  console.log('=== BLOG MIGRATION VERIFICATION ===');
  console.log(`Source posts in snapshot : ${sourcePosts.length}`);
  console.log(`Newly inserted into MySQL: ${createdCount}`);
  console.log(`Skipped (already present): ${skippedExisting}`);
  console.log(`Total posts now in MySQL : ${allDbPosts.length}`);
  console.log(`  - Published            : ${publishedCount}`);
  console.log(`  - Drafts               : ${draftCount}`);
  console.log(`Unique slugs verified    : ${uniqueSlugs} / ${allDbPosts.length}`);
  console.log(`Images mirrored locally  : ${totalImagesMirrored} (${imagesDownloaded} newly downloaded, ${imagesFailed} failed)`);
  console.log('\nMigrated posts in MySQL:');
  for (const p of allDbPosts) {
    console.log(`  - [${p.published ? 'PUBLISHED' : 'DRAFT'}] (${p.category}) /blog/${p.slug} — "${p.title}" (cover: ${p.coverImage || 'none'}, views: ${p.views})`);
  }
}

main()
  .catch((err) => {
    console.error('Blog migration failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
