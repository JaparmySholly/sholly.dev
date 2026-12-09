import type { NextFunction, Request, Response } from 'express';
import * as blogService from '../services/blogService';
import { validateAndSaveBlogImage } from '../utils/blogUpload';
import { blogCreateSchema, blogUpdateSchema } from '../validation/schemas';

export async function getPublishedPosts(req: Request, res: Response, next: NextFunction) {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const limitRaw = typeof req.query.limit === 'string' ? Number.parseInt(req.query.limit, 10) : undefined;
    const limit = limitRaw && !Number.isNaN(limitRaw) ? Math.min(Math.max(limitRaw, 1), 50) : undefined;

    const posts = await blogService.listPublishedPosts({ category, search, limit });
    res.json({ posts });
  } catch (err) {
    next(err);
  }
}

export async function getCategories(_req: Request, res: Response, next: NextFunction) {
  try {
    const categories = await blogService.listCategories();
    res.json({ categories });
  } catch (err) {
    next(err);
  }
}

export async function getPostBySlug(req: Request, res: Response, next: NextFunction) {
  try {
    const slug = String(req.params.slug || '').trim();
    const result = await blogService.getPublishedPostBySlug(slug);
    if (!result) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function recordPostView(req: Request, res: Response, next: NextFunction) {
  try {
    const slug = String(req.params.slug || '').trim();
    const views = await blogService.incrementPostViews(slug);
    if (views === null) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    res.json({ views });
  } catch (err) {
    next(err);
  }
}

export async function getAllPostsAdmin(_req: Request, res: Response, next: NextFunction) {
  try {
    const posts = await blogService.listAllPostsAdmin();
    res.json({ posts });
  } catch (err) {
    next(err);
  }
}

export async function createPostAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = blogCreateSchema.parse(req.body);
    const post = await blogService.createPost(parsed);
    res.status(201).json({ post });
  } catch (err) {
    next(err);
  }
}

export async function updatePostAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id || '').trim();
    const parsed = blogUpdateSchema.parse(req.body);
    const post = await blogService.updatePost(id, parsed);
    if (!post) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    res.json({ post });
  } catch (err) {
    next(err);
  }
}

export async function deletePostAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id || '').trim();
    const deleted = await blogService.deletePost(id);
    if (!deleted) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function uploadBlogImageAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const imageData = typeof req.body?.imageData === 'string' ? req.body.imageData : '';
    const result = validateAndSaveBlogImage(imageData);
    if (result.error || !result.image) {
      res.status(400).json({ error: result.error || 'Image upload failed.' });
      return;
    }
    res.status(201).json(result.image);
  } catch (err) {
    next(err);
  }
}
