import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../config/database';
import { env } from '../config/env';
import { calculateReadingTime, generateSlug } from '../utils/sanitize';
import {
  enqueueBlogPostCampaign,
  processNewsletterQueue,
} from './newsletterService';

export interface BlogPostDTO {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  cover_image: string | null;
  published: boolean;
  published_at: string | null;
  newsletter_sent: boolean;
  views: number;
  reading_time: number;
  created_at: string;
  updated_at: string;
}

function toDTO(post: {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  coverImage: string | null;
  published: boolean;
  publishedAt: Date | null;
  newsletterSent: boolean;
  views: number;
  createdAt: Date;
  updatedAt: Date;
}): BlogPostDTO {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    content: post.content,
    category: post.category,
    cover_image: post.coverImage,
    published: post.published,
    published_at: post.publishedAt ? post.publishedAt.toISOString() : null,
    newsletter_sent: post.newsletterSent,
    views: post.views,
    reading_time: calculateReadingTime(post.content),
    created_at: post.createdAt.toISOString(),
    updated_at: post.updatedAt.toISOString(),
  };
}

export async function listPublishedPosts(options?: {
  category?: string;
  search?: string;
  limit?: number;
}): Promise<BlogPostDTO[]> {
  const where: Record<string, unknown> = { published: true };

  if (options?.category && options.category !== 'All') {
    where.category = options.category;
  }

  if (options?.search) {
    const q = options.search.trim();
    if (q) {
      where.OR = [
        { title: { contains: q } },
        { excerpt: { contains: q } },
        { content: { contains: q } },
      ];
    }
  }

  const posts = await prisma.blogPost.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: options?.limit,
  });

  return posts.map(toDTO);
}

export async function listAllPostsAdmin(): Promise<BlogPostDTO[]> {
  const posts = await prisma.blogPost.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return posts.map(toDTO);
}

export async function listCategories(): Promise<string[]> {
  const rows = await prisma.blogPost.findMany({
    where: { published: true },
    select: { category: true },
    distinct: ['category'],
    orderBy: { category: 'asc' },
  });
  return rows.map((r) => r.category).filter(Boolean);
}

export async function getPublishedPostBySlug(slug: string): Promise<{
  post: BlogPostDTO;
  related: BlogPostDTO[];
} | null> {
  const post = await prisma.blogPost.findFirst({
    where: { slug, published: true },
  });

  if (!post) return null;

  const related = await prisma.blogPost.findMany({
    where: {
      published: true,
      category: post.category,
      NOT: { id: post.id },
    },
    orderBy: { createdAt: 'desc' },
    take: 3,
  });

  return {
    post: toDTO(post),
    related: related.map(toDTO),
  };
}

export async function incrementPostViews(slug: string): Promise<number | null> {
  const existing = await prisma.blogPost.findFirst({
    where: { slug, published: true },
    select: { id: true },
  });
  if (!existing) return null;

  const updated = await prisma.blogPost.update({
    where: { id: existing.id },
    data: { views: { increment: 1 } },
    select: { views: true },
  });
  return updated.views;
}

export async function createPost(input: {
  title: string;
  slug?: string;
  excerpt: string;
  content: string;
  category?: string;
  coverImage?: string | null;
  published?: boolean;
}): Promise<BlogPostDTO> {
  const slug = (input.slug ? generateSlug(input.slug) : generateSlug(input.title)) || `post-${Date.now()}`;
  const published = Boolean(input.published);

  const created = await prisma.blogPost.create({
    data: {
      title: input.title,
      slug,
      excerpt: input.excerpt,
      content: input.content,
      category: input.category || 'General',
      coverImage: input.coverImage ?? null,
      published,
      publishedAt: published ? new Date() : null,
    },
  });

  // Automatically enqueue newsletter campaign if created directly in published state
  if (created.published && !created.newsletterSent) {
    enqueueBlogPostCampaign(created.id)
      .then((enqueued) => {
        if (enqueued.created && enqueued.campaignId && enqueued.totalRecipients > 0) {
          return processNewsletterQueue({ campaignId: enqueued.campaignId });
        }
        return undefined;
      })
      .catch((err) => {
        console.error('[blogService] Automatic newsletter enqueue/dispatch failed:', err);
      });
  }

  return toDTO(created);
}

export async function updatePost(
  id: string,
  input: Partial<{
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    category: string;
    coverImage: string | null;
    published: boolean;
  }>
): Promise<BlogPostDTO | null> {
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) return null;

  const becomingPublished = input.published === true && !existing.published;

  const updated = await prisma.blogPost.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.slug !== undefined ? { slug: generateSlug(input.slug) } : {}),
      ...(input.excerpt !== undefined ? { excerpt: input.excerpt } : {}),
      ...(input.content !== undefined ? { content: input.content } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.coverImage !== undefined ? { coverImage: input.coverImage } : {}),
      ...(input.published !== undefined ? { published: input.published } : {}),
      ...(becomingPublished ? { publishedAt: new Date() } : {}),
    },
  });

  // Trigger automatic newsletter campaign on first publish (never on edits or republishes)
  if (becomingPublished && !updated.newsletterSent) {
    enqueueBlogPostCampaign(updated.id)
      .then((enqueued) => {
        if (enqueued.created && enqueued.campaignId && enqueued.totalRecipients > 0) {
          return processNewsletterQueue({ campaignId: enqueued.campaignId });
        }
        return undefined;
      })
      .catch((err) => {
        console.error('[blogService] Automatic newsletter enqueue/dispatch failed:', err);
      });
  }

  return toDTO(updated);
}

function extractLocalBlogImagePaths(coverImage: string | null, content: string): Set<string> {
  const paths = new Set<string>();
  const prefix = '/uploads/blog/';

  if (coverImage && coverImage.startsWith(prefix)) {
    paths.add(coverImage);
  }

  const regex = /\/uploads\/blog\/[A-Za-z0-9._-]+/g;
  const matches = content.match(regex) || [];
  for (const m of matches) {
    paths.add(m);
  }
  return paths;
}

export async function deletePost(
  id: string,
  options: { db?: typeof prisma; uploadDir?: string } = {}
): Promise<boolean> {
  const db = options.db || prisma;
  const uploadDir = options.uploadDir || env.uploadDir;

  const existing = await db.blogPost.findUnique({
    where: { id },
    select: { id: true, coverImage: true, content: true },
  });
  if (!existing) return false;

  const candidatePaths = extractLocalBlogImagePaths(existing.coverImage, existing.content);

  await db.blogPost.delete({ where: { id } });

  // Safely delete ONLY uploaded blog images that are not referenced by any remaining post
  if (candidatePaths.size > 0) {
    const remainingPosts = await db.blogPost.findMany({
      select: { coverImage: true, content: true },
    });
    const stillReferenced = new Set<string>();
    for (const post of remainingPosts) {
      for (const ref of extractLocalBlogImagePaths(post.coverImage, post.content)) {
        stillReferenced.add(ref);
      }
    }

    const blogUploadDir = path.join(uploadDir, 'blog');
    for (const imgPath of candidatePaths) {
      if (stillReferenced.has(imgPath)) continue;
      const safeFilename = path.basename(imgPath);
      const fullPath = path.join(blogUploadDir, safeFilename);
      if (fs.existsSync(fullPath)) {
        try {
          fs.unlinkSync(fullPath);
        } catch {
          // Non-fatal cleanup failure
        }
      }
    }
  }

  return true;
}
