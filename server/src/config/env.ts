import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

// Always resolve server/.env relative to this file (works whether started from root or server/)
// Preserve an explicitly injected process.env.PORT (e.g. Phusion Passenger / test harnesses)
const injectedPort = process.env.PORT;
const serverEnvPath = path.resolve(__dirname, '../../.env');
if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath, override: true });
} else {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
}
if (injectedPort) {
  process.env.PORT = injectedPort;
}

const parseOrigins = (raw: string | undefined): string[] => {
  if (!raw) {
    return [
      'http://localhost:5173',
      'http://localhost:5000',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:5000',
      'https://japarmysholly.dev',
      'https://www.japarmysholly.dev',
    ];
  }
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,
  appUrl: (process.env.APP_URL || 'https://japarmysholly.dev').replace(/\/$/, ''),
  uploadDir: process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : path.resolve(__dirname, '../../uploads'),
  corsOrigins: parseOrigins(process.env.CORS_ORIGIN),
  databaseUrl: process.env.DATABASE_URL || '',
  captchaSecret:
    process.env.CAPTCHA_SECRET || 'dev-only-captcha-secret-replace-in-production-32ch',
  sessionSecret:
    process.env.SESSION_SECRET ||
    process.env.CAPTCHA_SECRET ||
    'dev-only-session-secret-replace-in-production-32ch',
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPasswordHash: (process.env.ADMIN_PASSWORD_HASH || '').trim(),
  adminApiSecret: process.env.ADMIN_API_SECRET || '',
  blogIntegrationSecret: (process.env.BLOG_INTEGRATION_SECRET || '').trim(),
  shollyApiBaseUrl: (process.env.SHOLLY_API_BASE_URL || '').trim().replace(/\/+$/, ''),
  shollyAdminBridgeSecret: (process.env.SHOLLY_ADMIN_BRIDGE_SECRET || '').trim(),
  newsletterApiSecret: process.env.NEWSLETTER_API_SECRET || '',
  resendApiKey: process.env.RESEND_API_KEY || '',
  emailProvider: (
    (process.env.EMAIL_PROVIDER || 'smtp').trim().toLowerCase() === 'resend' ? 'resend' : 'smtp'
  ) as 'smtp' | 'resend',
  smtpHost: (process.env.SMTP_HOST || '').trim(),
  smtpPort: Number(process.env.SMTP_PORT) || 465,
  smtpSecure:
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE.trim().toLowerCase() === 'true'
      : (Number(process.env.SMTP_PORT) || 465) === 465,
  smtpUser: (process.env.SMTP_USER || '').trim(),
  smtpPass: process.env.SMTP_PASS || '',
  smtpTlsRejectUnauthorized:
    process.env.SMTP_TLS_REJECT_UNAUTHORIZED !== undefined
      ? process.env.SMTP_TLS_REJECT_UNAUTHORIZED.trim().toLowerCase() !== 'false'
      : true,
  emailHourlyLimit: Math.min(200, Math.max(1, Number(process.env.EMAIL_HOURLY_LIMIT) || 180)),
  emailBatchSize: Math.min(50, Math.max(1, Number(process.env.EMAIL_BATCH_SIZE) || 15)),
  newsletterMaxRetries: Math.min(10, Math.max(1, Number(process.env.NEWSLETTER_MAX_RETRIES) || 3)),
  confirmationTokenTtlHours: Math.min(
    168,
    Math.max(1, Number(process.env.CONFIRMATION_TOKEN_TTL_HOURS) || 24)
  ),
  newsletterFromEmail: process.env.NEWSLETTER_FROM_EMAIL || 'info@japarmysholly.dev',
  contactFromEmail: process.env.CONTACT_FROM_EMAIL || 'info@japarmysholly.dev',
  contactToEmail: process.env.CONTACT_TO_EMAIL || 'info@japarmysholly.dev',
};
