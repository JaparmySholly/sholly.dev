import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env';

export const MAX_BLOG_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface SavedBlogImage {
  url: string;
  filename: string;
  size: number;
  mimeType: string;
}

/**
 * Validates a base64-encoded image using actual magic-byte file signatures
 * (PNG, JPEG, WebP, GIF only), enforces <= 5 MB size limit, and saves to
 * `<UPLOAD_DIR>/blog/blog-<uuid>.<ext>` with no user-controlled filename.
 */
export function validateAndSaveBlogImage(
  imageData: string,
  uploadDir = env.uploadDir
): { image?: SavedBlogImage; error?: string } {
  if (!imageData || typeof imageData !== 'string') {
    return { error: 'Image data is required.' };
  }

  const match = imageData.match(
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i
  );
  if (!match) {
    return { error: 'Unsupported image format. Please upload a JPG, PNG, WebP, or GIF image.' };
  }

  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0) {
    return { error: 'Uploaded image file is empty.' };
  }
  if (buffer.length > MAX_BLOG_IMAGE_BYTES) {
    return { error: 'Image exceeds the 5 MB maximum file size limit.' };
  }

  // Strict magic-byte file signature detection (prevents disguised SVG/HTML/PHP/EXE uploads)
  let ext: 'png' | 'jpg' | 'webp' | 'gif' | null = null;
  let mimeType = '';

  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    ext = 'png';
    mimeType = 'image/png';
  } else if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    ext = 'jpg';
    mimeType = 'image/jpeg';
  } else if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    ext = 'webp';
    mimeType = 'image/webp';
  } else if (
    buffer.length >= 6 &&
    (buffer.subarray(0, 6).toString('ascii') === 'GIF87a' ||
      buffer.subarray(0, 6).toString('ascii') === 'GIF89a')
  ) {
    ext = 'gif';
    mimeType = 'image/gif';
  }

  if (!ext) {
    return {
      error:
        'File failed binary image signature verification. Only genuine JPG, PNG, WebP, and GIF images are allowed.',
    };
  }

  const blogUploadDir = path.join(uploadDir, 'blog');
  fs.mkdirSync(blogUploadDir, { recursive: true });

  // Cryptographically random filename prevents path traversal & collisions
  const filename = `blog-${crypto.randomUUID()}.${ext}`;
  const fullPath = path.join(blogUploadDir, filename);
  fs.writeFileSync(fullPath, buffer);

  return {
    image: {
      url: `/uploads/blog/${filename}`,
      filename,
      size: buffer.length,
      mimeType,
    },
  };
}
