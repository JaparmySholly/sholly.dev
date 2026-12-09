import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { Resend } from 'resend';
import { env } from '../config/env';

const INLINE_LOGO_CID = 'japarmy-logo-dark';
const LOCAL_DARK_LOGO_PATH = path.resolve(__dirname, '../../assets/logo-full-dark.png');

let resendClient: Resend | null = null;
let smtpTransporter: Transporter | null = null;

function getResend(): Resend | null {
  if (!env.resendApiKey) return null;
  if (!resendClient) {
    resendClient = new Resend(env.resendApiKey);
  }
  return resendClient;
}

function isSmtpConfigured(): boolean {
  return Boolean(env.smtpHost && env.smtpUser && env.smtpPass);
}

function getSmtpTransporter(): Transporter | null {
  if (!isSmtpConfigured()) return null;
  if (!smtpTransporter) {
    smtpTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
      tls: {
        rejectUnauthorized: env.smtpTlsRejectUnauthorized,
      },
      connectionTimeout: 15_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  return smtpTransporter;
}

export function resetEmailTransport(): void {
  if (smtpTransporter) {
    smtpTransporter.close();
    smtpTransporter = null;
  }
  resendClient = null;
}

export interface SendEmailInput {
  from: string;
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}

export interface SendEmailResult {
  sent: boolean;
  id?: string;
  response?: string;
  skipped?: boolean;
  error?: string;
  provider?: 'smtp' | 'resend';
}

export interface EmailHealthReport {
  ok: boolean;
  provider: 'smtp' | 'resend';
  configured: boolean;
  host?: string;
  port?: number;
  secure?: boolean;
  fromEmail: string;
  hourlyLimit: number;
  batchSize: number;
  message: string;
}

export async function verifyEmailTransport(): Promise<EmailHealthReport> {
  const provider = env.emailProvider;

  if (provider === 'resend') {
    const configured = Boolean(env.resendApiKey);
    return {
      ok: configured,
      provider: 'resend',
      configured,
      fromEmail: env.newsletterFromEmail,
      hourlyLimit: env.emailHourlyLimit,
      batchSize: env.emailBatchSize,
      message: configured
        ? 'Resend API key is configured and ready.'
        : 'RESEND_API_KEY is not configured on the server.',
    };
  }

  if (!isSmtpConfigured()) {
    return {
      ok: false,
      provider: 'smtp',
      configured: false,
      host: env.smtpHost || undefined,
      port: env.smtpPort,
      secure: env.smtpSecure,
      fromEmail: env.newsletterFromEmail,
      hourlyLimit: env.emailHourlyLimit,
      batchSize: env.emailBatchSize,
      message: 'SMTP is not fully configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in server/.env.',
    };
  }

  try {
    const transporter = getSmtpTransporter()!;
    await transporter.verify();
    return {
      ok: true,
      provider: 'smtp',
      configured: true,
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      fromEmail: env.newsletterFromEmail,
      hourlyLimit: env.emailHourlyLimit,
      batchSize: env.emailBatchSize,
      message: `SMTP connection verified successfully (${env.smtpHost}:${env.smtpPort}, ${env.smtpSecure ? 'TLS/SSL' : 'STARTTLS'}).`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMTP verification failed';
    return {
      ok: false,
      provider: 'smtp',
      configured: true,
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      fromEmail: env.newsletterFromEmail,
      hourlyLimit: env.emailHourlyLimit,
      batchSize: env.emailBatchSize,
      message: `SMTP connection failed: ${msg}`,
    };
  }
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const provider = env.emailProvider;

  if (provider === 'resend') {
    const resend = getResend();
    if (!resend) {
      console.warn(`[emailService] RESEND_API_KEY not configured. Skipped email to ${input.to}.`);
      return { sent: false, skipped: true, provider: 'resend' };
    }

    try {
      const { data, error } = await resend.emails.send({
        from: input.from,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
        replyTo: input.replyTo,
        headers: input.headers,
      });

      if (error) {
        return { sent: false, error: error.message || 'Resend API error', provider: 'resend' };
      }

      return { sent: true, id: data?.id, provider: 'resend' };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown Resend email error';
      return { sent: false, error: message, provider: 'resend' };
    }
  }

  // Default: Configurable SMTP transport (Namecheap hosting email / any standard SMTP)
  const transporter = getSmtpTransporter();
  if (!transporter) {
    console.warn(
      `[emailService] SMTP not configured (SMTP_HOST/SMTP_USER/SMTP_PASS missing). Skipped email to ${input.to}.`
    );
    return { sent: false, skipped: true, provider: 'smtp' };
  }

  try {
    let htmlToSend = input.html;
    const attachments: Array<{
      filename: string;
      path: string;
      cid: string;
      contentDisposition: 'inline';
    }> = [];

    // Embed the official dark-ink logo inline via CID when sending via SMTP so Gmail,
    // Outlook, and Apple Mail display it reliably even before production deploy or when
    // remote images are blocked.
    const publicLogoUrl = `${env.appUrl.replace(/\/$/, '')}/logo-full-dark.png`;
    if (htmlToSend.includes(publicLogoUrl) && fs.existsSync(LOCAL_DARK_LOGO_PATH)) {
      htmlToSend = htmlToSend.split(publicLogoUrl).join(`cid:${INLINE_LOGO_CID}`);
      attachments.push({
        filename: 'logo-full-dark.png',
        path: LOCAL_DARK_LOGO_PATH,
        cid: INLINE_LOGO_CID,
        contentDisposition: 'inline',
      });
    }

    const info = await transporter.sendMail({
      from: input.from,
      to: input.to,
      subject: input.subject,
      html: htmlToSend,
      text: input.text,
      replyTo: input.replyTo,
      headers: input.headers,
      attachments: attachments.length > 0 ? attachments : undefined,
    });

    return {
      sent: true,
      id: info.messageId,
      response: info.response,
      provider: 'smtp',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown SMTP error';
    return { sent: false, error: message, provider: 'smtp' };
  }
}
