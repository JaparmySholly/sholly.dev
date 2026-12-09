import { prisma } from '../config/database';
import { env } from '../config/env';
import { verifyCaptchaAnswer } from '../utils/captcha';
import { hashIp, normalizeEmail } from '../utils/sanitize';
import { generateContactNotificationEmail } from '../templates/emailTemplates';
import { sendEmail } from './emailService';

export interface ContactSubmissionInput {
  name: string;
  email: string;
  message: string;
  captchaToken: string;
  captchaAnswer: string | number;
  ip?: string;
}

export interface ContactDeps {
  db?: typeof prisma;
  sendEmailFn?: typeof sendEmail;
}

export async function submitContactMessage(
  input: ContactSubmissionInput,
  deps: ContactDeps = {}
): Promise<{
  success: boolean;
  statusCode: number;
  message: string;
  id?: string;
}> {
  const db = deps.db || prisma;
  const dispatchEmail = deps.sendEmailFn || sendEmail;

  // 1. Server-side mathematical CAPTCHA verification
  const captchaCheck = verifyCaptchaAnswer(input.captchaToken, input.captchaAnswer);
  if (!captchaCheck.valid) {
    return {
      success: false,
      statusCode: 400,
      message: captchaCheck.reason || 'Security verification failed.',
    };
  }

  const normalizedEmail = normalizeEmail(input.email);

  // 2. Store contact submission securely in MySQL
  const record = await db.contactMessage.create({
    data: {
      name: input.name.trim(),
      email: normalizedEmail,
      message: input.message.trim(),
      ipHash: hashIp(input.ip),
      emailNotified: false,
    },
  });

  // 3. Send notification email via configured email transport (SMTP or Resend)
  const rendered = generateContactNotificationEmail({
    name: input.name.trim(),
    email: normalizedEmail,
    message: input.message.trim(),
    appUrl: env.appUrl,
  });
  const emailResult = await dispatchEmail({
    from: `Portfolio <${env.contactFromEmail}>`,
    to: env.contactToEmail,
    replyTo: normalizedEmail,
    subject: `New Portfolio Inquiry from ${input.name.trim()}`,
    html: rendered.html,
    text: rendered.text,
  });

  if (emailResult.sent) {
    await db.contactMessage.update({
      where: { id: record.id },
      data: { emailNotified: true },
    });
  } else if (!emailResult.skipped) {
    console.error('[contactService] Notification email failed:', emailResult.error);
  }

  return {
    success: true,
    statusCode: 201,
    id: record.id,
    message: 'Your message has been transmitted successfully. I will respond shortly.',
  };
}

export async function listContactMessagesAdmin(
  options: { page?: number; limit?: number; search?: string } = {},
  db: typeof prisma = prisma
) {
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(50, Math.max(1, options.limit || 20));
  const where = options.search?.trim()
    ? {
        OR: [
          { name: { contains: options.search.trim() } },
          { email: { contains: options.search.trim() } },
          { message: { contains: options.search.trim() } },
        ],
      }
    : undefined;

  const [items, total] = await Promise.all([
    db.contactMessage.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        email: true,
        message: true,
        emailNotified: true,
        createdAt: true,
      },
    }),
    db.contactMessage.count({ where }),
  ]);

  return {
    messages: items.map((m) => ({
      ...m,
      createdAt: m.createdAt.toISOString(),
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function deleteContactMessageAdmin(
  id: string,
  db: typeof prisma = prisma
): Promise<boolean> {
  try {
    await db.contactMessage.delete({ where: { id } });
    return true;
  } catch {
    return false;
  }
}
