import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { MAX_BLOG_IMAGE_BYTES, validateAndSaveBlogImage } from '../src/utils/blogUpload';
import { deletePost } from '../src/services/blogService';
import {
  ADMIN_SESSION_COOKIE,
  createAdminSession,
  hashPasswordArgon2id,
} from '../src/utils/adminAuth';
import { env } from '../src/config/env';
import { createApp } from '../src/app';

// Minimal valid 1x1 PNG (genuine PNG signature)
const VALID_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
// Minimal valid GIF89a header
const VALID_GIF_B64 = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'binary').toString('base64');

describe('Blog Image Upload Validation & Security', () => {
  it('accepts genuine PNG and GIF signatures and rejects disguised SVG/PHP and oversized files', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-upload-test-'));
    try {
      const pngRes = validateAndSaveBlogImage(`data:image/png;base64,${VALID_PNG_B64}`, tmpDir);
      assert.ok(pngRes.image);
      assert.match(pngRes.image.url, /^\/uploads\/blog\/blog-[a-f0-9-]+\.png$/);
      assert.equal(fs.existsSync(path.join(tmpDir, 'blog', pngRes.image.filename)), true);

      const gifRes = validateAndSaveBlogImage(`data:image/gif;base64,${VALID_GIF_B64}`, tmpDir);
      assert.ok(gifRes.image);
      assert.match(gifRes.image.url, /\.gif$/);

      // Disguised SVG/HTML script claiming to be PNG
      const fakePng = `data:image/png;base64,${Buffer.from('<svg onload=alert(1)></svg>').toString('base64')}`;
      const fakeRes = validateAndSaveBlogImage(fakePng, tmpDir);
      assert.ok(fakeRes.error);
      assert.equal(fakeRes.image, undefined);

      // Disguised PHP script claiming to be JPEG
      const fakePhp = `data:image/jpeg;base64,${Buffer.from('<?php system($_GET["c"]); ?>').toString('base64')}`;
      const phpRes = validateAndSaveBlogImage(fakePhp, tmpDir);
      assert.ok(phpRes.error);

      // Oversized payload (> 5 MB)
      const hugeBuf = Buffer.alloc(MAX_BLOG_IMAGE_BYTES + 1024, 0);
      hugeBuf.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
      const bigRes = validateAndSaveBlogImage(`data:image/png;base64,${hugeBuf.toString('base64')}`, tmpDir);
      assert.ok(bigRes.error);
      assert.match(bigRes.error, /5 MB/i);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces admin auth + CSRF on POST /api/blog/admin/upload-image and serves uploaded image safely', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-upload-http-'));
    const prevUploadDir = env.uploadDir;
    env.uploadDir = tmpDir;

    const app = createApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;

    try {
      // 1. Unauthenticated -> 401
      const unauth = await fetch(`${base}/api/blog/admin/upload-image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData: `data:image/png;base64,${VALID_PNG_B64}` }),
      });
      assert.equal(unauth.status, 401);

      // 2. Authenticated cookie WITHOUT CSRF token -> 403
      const { session, cookieValue } = createAdminSession('japarmysholly@gmail.com');
      const cookieHeader = `${ADMIN_SESSION_COOKIE}=${cookieValue}`;

      const noCsrf = await fetch(`${base}/api/blog/admin/upload-image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
        body: JSON.stringify({ imageData: `data:image/png;base64,${VALID_PNG_B64}` }),
      });
      assert.equal(noCsrf.status, 403);

      // 3. Authenticated cookie WITH CSRF token -> 201 and image is served at returned URL
      const okUpload = await fetch(`${base}/api/blog/admin/upload-image`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieHeader,
          'x-csrf-token': session.csrfToken,
        },
        body: JSON.stringify({ imageData: `data:image/png;base64,${VALID_PNG_B64}` }),
      });
      assert.equal(okUpload.status, 201);
      const uploaded = (await okUpload.json()) as { url: string; mimeType: string };
      assert.match(uploaded.url, /^\/uploads\/blog\/blog-[a-f0-9-]+\.png$/);
      assert.equal(uploaded.mimeType, 'image/png');

      // 4. Verify publicly accessible URL returns 200 on BOTH /uploads/... and /api/uploads/... (Passenger mount)
      const imgGet = await fetch(`${base}${uploaded.url}`);
      assert.equal(imgGet.status, 200);
      assert.equal(imgGet.headers.get('x-content-type-options'), 'nosniff');

      const apiImgGet = await fetch(`${base}/api${uploaded.url}`);
      assert.equal(apiImgGet.status, 200);
      assert.equal(apiImgGet.headers.get('x-content-type-options'), 'nosniff');

      // 5. Verify DELETE /api/blog/:id requires auth (401) and CSRF (403)
      const unauthDel = await fetch(`${base}/api/blog/nonexistent-id`, {
        method: 'DELETE',
      });
      assert.equal(unauthDel.status, 401);

      const noCsrfDel = await fetch(`${base}/api/blog/nonexistent-id`, {
        method: 'DELETE',
        headers: { Cookie: cookieHeader },
      });
      assert.equal(noCsrfDel.status, 403);
    } finally {
      env.uploadDir = prevUploadDir;
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('deletes unreferenced uploaded images on post deletion while preserving images referenced by other posts', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-delete-cleanup-'));
    try {
      const uniqueCover = validateAndSaveBlogImage(`data:image/png;base64,${VALID_PNG_B64}`, tmpDir);
      const uniqueInline = validateAndSaveBlogImage(`data:image/gif;base64,${VALID_GIF_B64}`, tmpDir);
      const sharedInline = validateAndSaveBlogImage(`data:image/png;base64,${VALID_PNG_B64}`, tmpDir);

      assert.ok(uniqueCover.image && uniqueInline.image && sharedInline.image);

      const posts = [
        {
          id: 'post-to-delete',
          coverImage: uniqueCover.image.url,
          content: `Unique: ![a](${uniqueInline.image.url}) Shared: ![b](${sharedInline.image.url})`,
        },
        {
          id: 'other-post',
          coverImage: null as string | null,
          content: `Still using shared image: ![shared](${sharedInline.image.url})`,
        },
      ];

      const mockDb = {
        blogPost: {
          findUnique: async ({ where }: { where: { id: string } }) =>
            posts.find((p) => p.id === where.id) ?? null,
          delete: async ({ where }: { where: { id: string } }) => {
            const idx = posts.findIndex((p) => p.id === where.id);
            if (idx === -1) throw new Error('Not found');
            const [removed] = posts.splice(idx, 1);
            return removed;
          },
          findMany: async () => posts.map((p) => ({ coverImage: p.coverImage, content: p.content })),
        },
      };

      const deleted = await deletePost('post-to-delete', { db: mockDb, uploadDir: tmpDir });
      assert.equal(deleted, true);
      assert.equal(posts.length, 1);

      // Unique images should be removed from disk
      assert.equal(fs.existsSync(path.join(tmpDir, 'blog', uniqueCover.image.filename)), false);
      assert.equal(fs.existsSync(path.join(tmpDir, 'blog', uniqueInline.image.filename)), false);
      // Shared image referenced by other-post MUST be preserved
      assert.equal(fs.existsSync(path.join(tmpDir, 'blog', sharedInline.image.filename)), true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('supports full admin login, session check, upload, logout, and re-login without triggering 429', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-workflow-http-'));
    const prevUploadDir = env.uploadDir;
    const prevEmail = env.adminEmail;
    const prevHash = env.adminPasswordHash;

    const testEmail = 'admin-workflow-test@example.com';
    const testPass = 'Str0ng!WorkflowTestPass#2026';
    env.uploadDir = tmpDir;
    env.adminEmail = testEmail;
    env.adminPasswordHash = await hashPasswordArgon2id(testPass);

    const app = createApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;

    try {
      // 1. Login
      const loginRes = await fetch(`${base}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPass }),
      });
      assert.equal(loginRes.status, 200);
      const setCookie = loginRes.headers.get('set-cookie') || '';
      const cookiePair = setCookie.split(';')[0];
      assert.ok(cookiePair.startsWith(`${ADMIN_SESSION_COOKIE}=`));
      const loginJson = (await loginRes.json()) as { csrfToken: string };
      assert.ok(loginJson.csrfToken);

      // 2. Session check
      const sessRes = await fetch(`${base}/api/admin/session`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(sessRes.status, 200);

      // 3. Upload image
      const upRes = await fetch(`${base}/api/blog/admin/upload-image`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookiePair,
          'x-csrf-token': loginJson.csrfToken,
        },
        body: JSON.stringify({ imageData: `data:image/png;base64,${VALID_PNG_B64}` }),
      });
      assert.equal(upRes.status, 201);

      // 4. Logout (requires CSRF)
      const logoutRes = await fetch(`${base}/api/admin/logout`, {
        method: 'POST',
        headers: { Cookie: cookiePair, 'x-csrf-token': loginJson.csrfToken },
      });
      assert.equal(logoutRes.status, 200);

      // 5. Session is now invalidated
      const afterLogout = await fetch(`${base}/api/admin/session`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(afterLogout.status, 401);

      // 6. Re-login succeeds cleanly
      const reloginRes = await fetch(`${base}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPass }),
      });
      assert.equal(reloginRes.status, 200);
    } finally {
      env.uploadDir = prevUploadDir;
      env.adminEmail = prevEmail;
      env.adminPasswordHash = prevHash;
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
