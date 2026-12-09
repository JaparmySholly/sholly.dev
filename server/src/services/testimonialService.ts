import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { TestimonialStatus } from '@prisma/client';
import { prisma } from '../config/database';
import { verifyCaptchaAnswer } from '../utils/captcha';
import { hashIp, normalizeEmail } from '../utils/sanitize';

const MAX_IMAGE_BYTES = 1024 * 1024; // 1 MB
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads/testimonials');

export interface PublicTestimonialDTO {
  id: string;
  name: string;
  designation: string | null;
  organisation: string | null;
  collaborationType: string | null;
  message: string;
  rating: number | null;
  imageUrl: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export interface AdminTestimonialDTO extends PublicTestimonialDTO {
  email: string;
  status: TestimonialStatus;
  consentGiven: boolean;
  updatedAt: string;
}

export interface TestimonialDeps {
  db?: typeof prisma;
}

function toPublicDTO(row: {
  id: string;
  name: string;
  designation: string | null;
  organisation: string | null;
  collaborationType: string | null;
  message: string;
  rating: number | null;
  imageUrl: string | null;
  approvedAt: Date | null;
  createdAt: Date;
}): PublicTestimonialDTO {
  return {
    id: row.id,
    name: row.name,
    designation: row.designation,
    organisation: row.organisation,
    collaborationType: row.collaborationType,
    message: row.message,
    rating: row.rating,
    imageUrl: row.imageUrl,
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

function toAdminDTO(row: {
  id: string;
  name: string;
  email: string;
  designation: string | null;
  organisation: string | null;
  collaborationType: string | null;
  message: string;
  rating: number | null;
  imageUrl: string | null;
  status: TestimonialStatus;
  consentGiven: boolean;
  approvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): AdminTestimonialDTO {
  return {
    ...toPublicDTO(row),
    email: row.email,
    status: row.status,
    consentGiven: row.consentGiven,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Validates an optional base64 data URL image by magic bytes (PNG, JPEG, WebP only),
 * enforces <= 1 MB size limit, and saves to uploads/testimonials/<uuid>.<ext>.
 */
export function validateAndSaveProfileImage(imageData: string | null | undefined): {
  imageUrl: string | null;
  error?: string;
} {
  if (!imageData) return { imageUrl: null };

  const match = imageData.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    return { imageUrl: null, error: 'Profile image must be a valid PNG, JPEG, or WebP image.' };
  }

  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    return { imageUrl: null, error: 'Profile image must be 1 MB or smaller.' };
  }

  // Magic-byte verification to prevent disguised SVG/HTML/script uploads
  let ext: 'png' | 'jpg' | 'webp' | null = null;
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    ext = 'png';
  } else if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    ext = 'jpg';
  } else if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    ext = 'webp';
  }

  if (!ext) {
    return {
      imageUrl: null,
      error: 'Uploaded file failed image signature verification. Use PNG, JPEG, or WebP.',
    };
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const filename = `${crypto.randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);

  return { imageUrl: `/uploads/testimonials/${filename}` };
}

function sanitizeText(val: string | null | undefined): string | null {
  if (!val) return null;
  const cleaned = val.trim().replace(/[<>]/g, '');
  return cleaned.length > 0 ? cleaned : null;
}

export async function listApprovedTestimonials(
  deps: TestimonialDeps = {}
): Promise<PublicTestimonialDTO[]> {
  const db = deps.db || prisma;
  const rows = await db.testimonial.findMany({
    where: { status: 'approved' },
    orderBy: [{ approvedAt: 'desc' }, { createdAt: 'desc' }],
  });
  return rows.map(toPublicDTO);
}

export async function submitTestimonial(
  input: {
    name: string;
    email: string;
    designation?: string;
    organisation?: string;
    collaborationType?: string;
    message: string;
    rating?: number | null;
    imageData?: string | null;
    consentGiven: true;
    captchaToken: string;
    captchaAnswer: string | number;
    ip?: string;
  },
  deps: TestimonialDeps = {}
): Promise<{ success: boolean; statusCode: number; message: string; id?: string }> {
  const db = deps.db || prisma;

  const captchaCheck = verifyCaptchaAnswer(input.captchaToken, input.captchaAnswer);
  if (!captchaCheck.valid) {
    return {
      success: false,
      statusCode: 400,
      message: captchaCheck.reason || 'Security verification failed.',
    };
  }

  const imgResult = validateAndSaveProfileImage(input.imageData);
  if (imgResult.error) {
    return {
      success: false,
      statusCode: 400,
      message: imgResult.error,
    };
  }

  const created = await db.testimonial.create({
    data: {
      name: input.name.trim().replace(/[<>]/g, ''),
      email: normalizeEmail(input.email),
      designation: sanitizeText(input.designation),
      organisation: sanitizeText(input.organisation),
      collaborationType: sanitizeText(input.collaborationType),
      message: input.message.trim().replace(/[<>]/g, ''),
      rating: typeof input.rating === 'number' ? input.rating : null,
      imageUrl: imgResult.imageUrl,
      status: 'pending',
      consentGiven: true,
      ipHash: hashIp(input.ip),
      approvedAt: null,
    },
  });

  return {
    success: true,
    statusCode: 201,
    id: created.id,
    message:
      'Thank you for sharing your experience! Your testimonial has been submitted and will be reviewed before publication.',
  };
}

export async function listAllTestimonialsAdmin(
  statusFilter?: TestimonialStatus,
  deps: TestimonialDeps = {}
): Promise<AdminTestimonialDTO[]> {
  const db = deps.db || prisma;
  const rows = await db.testimonial.findMany({
    where: statusFilter ? { status: statusFilter } : undefined,
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(toAdminDTO);
}

export async function updateTestimonialStatusAdmin(
  id: string,
  status: TestimonialStatus,
  deps: TestimonialDeps = {}
): Promise<AdminTestimonialDTO | null> {
  const db = deps.db || prisma;
  const existing = await db.testimonial.findUnique({ where: { id } });
  if (!existing) return null;

  const updated = await db.testimonial.update({
    where: { id },
    data: {
      status,
      approvedAt: status === 'approved' ? new Date() : null,
    },
  });
  return toAdminDTO(updated);
}

export async function updateTestimonialAdmin(
  id: string,
  input: {
    name?: string;
    designation?: string | null;
    organisation?: string | null;
    collaborationType?: string | null;
    message?: string;
    rating?: number | null;
    imageUrl?: string | null;
    status?: TestimonialStatus;
  },
  deps: TestimonialDeps = {}
): Promise<AdminTestimonialDTO | null> {
  const db = deps.db || prisma;
  const existing = await db.testimonial.findUnique({ where: { id } });
  if (!existing) return null;

  const nextStatus = input.status ?? existing.status;
  const approvedAt =
    input.status !== undefined
      ? nextStatus === 'approved'
        ? existing.approvedAt || new Date()
        : null
      : existing.approvedAt;

  const updated = await db.testimonial.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim().replace(/[<>]/g, '') } : {}),
      ...(input.designation !== undefined ? { designation: sanitizeText(input.designation) } : {}),
      ...(input.organisation !== undefined ? { organisation: sanitizeText(input.organisation) } : {}),
      ...(input.collaborationType !== undefined
        ? { collaborationType: sanitizeText(input.collaborationType) }
        : {}),
      ...(input.message !== undefined ? { message: input.message.trim().replace(/[<>]/g, '') } : {}),
      ...(input.rating !== undefined ? { rating: input.rating } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
      ...(input.status !== undefined ? { status: input.status, approvedAt } : {}),
    },
  });

  return toAdminDTO(updated);
}

export async function deleteTestimonialAdmin(
  id: string,
  deps: TestimonialDeps = {}
): Promise<boolean> {
  const db = deps.db || prisma;
  const existing = await db.testimonial.findUnique({ where: { id } });
  if (!existing) return false;

  await db.testimonial.delete({ where: { id } });

  // Remove uploaded local image file if it was stored by this server
  if (existing.imageUrl && existing.imageUrl.startsWith('/uploads/testimonials/')) {
    const filename = path.basename(existing.imageUrl);
    const fullPath = path.join(UPLOAD_DIR, filename);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  }

  return true;
}
