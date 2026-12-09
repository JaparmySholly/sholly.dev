# Environment Variables, Security & Maintenance Guide

## 1. Backend Production Environment Variables (cPanel Node.js App)

Never commit real secrets to Git or upload `.env` to a public web directory.

| Variable | Required | Production Value / Notes |
|---|---|---|
| `NODE_ENV` | Yes | `production` |
| `PORT` | Auto | Injected automatically by Phusion Passenger |
| `APP_URL` | Yes | `https://japarmysholly.dev` |
| `CORS_ORIGIN` | Yes | `https://japarmysholly.dev,https://www.japarmysholly.dev` |
| `UPLOAD_DIR` | Yes | `/home/<CPANEL_USER>/portfolio-uploads` (persistent directory outside build folders) |
| `DATABASE_URL` | Yes | `mysql://<DB_USER>:<DB_PASS>@localhost:3306/<DB_NAME>?connection_limit=5&pool_timeout=20` |
| `ADMIN_EMAIL` | Yes | `japarmysholly@gmail.com` |
| `ADMIN_PASSWORD_HASH` | Yes | Argon2id hash generated via `npm run admin:hash-password` (never plain-text) |
| `SESSION_SECRET` | Yes | Random 64-char hex string (signs HttpOnly `admin_session` cookie) |
| `CAPTCHA_SECRET` | Yes | Random 64-char hex string (HMAC-SHA256 for math CAPTCHA) |
| `NEWSLETTER_API_SECRET` | Yes | Random 64-char hex string (protects cron queue endpoint) |
| `EMAIL_PROVIDER` | Yes | `smtp` (optional fallback: `resend`) |
| `SMTP_HOST` | Yes | `premium82.web-hosting.com` |
| `SMTP_PORT` | Yes | `465` |
| `SMTP_SECURE` | Yes | `true` |
| `SMTP_USER` | Yes | `info@japarmysholly.dev` |
| `SMTP_PASS` | Yes | Private mailbox password (entered privately in cPanel — never in Git/chat/logs) |
| `SMTP_TLS_REJECT_UNAUTHORIZED` | Yes | `true` |
| `NEWSLETTER_FROM_EMAIL` | Yes | `info@japarmysholly.dev` |
| `CONTACT_FROM_EMAIL` | Yes | `info@japarmysholly.dev` |
| `CONTACT_TO_EMAIL` | Yes | `japarmysholly@gmail.com` |
| `EMAIL_HOURLY_LIMIT` | Yes | `180` (stays below Namecheap's 200/hr domain cap) |
| `EMAIL_BATCH_SIZE` | Yes | `15` |
| `NEWSLETTER_MAX_RETRIES` | Yes | `3` |
| `CONFIRMATION_TOKEN_TTL_HOURS` | Yes | `24` |
| `RESEND_API_KEY` | Optional | Leave empty unless switching `EMAIL_PROVIDER="resend"` |
| `ADMIN_API_SECRET` | Optional | Leave empty (browser `/admin` uses Argon2id email/password + HttpOnly cookie + CSRF) |

## 2. Frontend Production Environment (`client/`)

- Same-origin deploy (`https://japarmysholly.dev` + `https://japarmysholly.dev/api`): leave `VITE_API_BASE_URL` empty (built-in default).
- Never place any server secrets in `client/.env*` or `client/dist/`.

## 3. Backups & Maintenance

- **Database backup**: Download via **cPanel → Backup** or `mysqldump -u <DB_USER> -p <DB_NAME> | gzip > backup_$(date +%F).sql.gz`.
- **Uploads backup**: Back up `/home/<CPANEL_USER>/portfolio-uploads/` regularly (automatically included in full cPanel home directory backups).
- **Newsletter diagnostics**: Use `/admin` → **Campaigns** → **Check SMTP Health** and monitor `/home/<CPANEL_USER>/logs/newsletter-cron.log`.
