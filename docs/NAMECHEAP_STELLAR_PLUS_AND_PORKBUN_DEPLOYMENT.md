# Namecheap Stellar Plus Deployment & Porkbun DNS Guide

**Domain**: `japarmysholly.dev` (remains registered at **Porkbun** — do **not** transfer the domain)
**Hosting**: **Namecheap Stellar Plus** (cPanel shared hosting with Node.js Selector / Phusion Passenger, MySQL, cPanel Email & Cron Jobs)

---

## 1. Namecheap Stellar Plus Capabilities & Constraints

| Capability | Stellar Plus Behaviour | How This App Handles It |
|---|---|---|
| **Node.js Runtime** | cPanel **Setup Node.js App** (CloudLinux Phusion Passenger). Supports Node.js 18 / 20 / 22 (verify exact version in cPanel). | Entry point is `server/app.js` (exports/starts compiled `dist/index.js`). Uses `process.env.PORT` injected by Passenger. |
| **Background Workers** | Passenger recycles idle Node processes; long-lived in-memory background workers are **not** reliable. | All newsletter campaigns & deliveries are persisted in **MySQL** (`newsletter_campaigns`, `newsletter_deliveries`) and processed in small batches by a **cPanel Cron Job**. Stale `processing` rows (>10 min) auto-recover. |
| **MySQL** | Shared MySQL via cPanel **MySQL Databases** with per-user connection limits. | `DATABASE_URL` includes `?connection_limit=5&pool_timeout=20`. Prisma schema includes `rhel-openssl-1.0.x`, `rhel-openssl-1.1.x`, and `rhel-openssl-3.0.x` binary targets for CloudLinux. |
| **Persistent File Storage** | Files inside `public_html` or build folders can be overwritten on deploy. | Set `UPLOAD_DIR=/home/<CPANEL_USER>/portfolio-uploads` outside `public_html` and `server/dist`. Express serves `/uploads/*` from `UPLOAD_DIR`. |
| **Outgoing Email Limit** | **200 emails / hour / domain** on Stellar Plus. | Configurable `EMAIL_HOURLY_LIMIT=180` (leaves headroom for contact & opt-in confirmation emails) and `EMAIL_BATCH_SIZE=15` per cron run. |
| **Cron Jobs** | Supported in cPanel **Cron Jobs** (minimum interval typically 5 minutes on Stellar Plus). | Runs every 10 minutes via cPanel Node virtualenv binary or `curl` to `POST /api/newsletter/process-queue`. |

---

## 2. Production Build & Upload Steps

### A. Build Locally
1. **Frontend**:
   ```bash
   cd client
   npm run build
   ```
   Upload the contents of `client/dist/` into `/home/<CPANEL_USER>/public_html/`.
   Ensure `public_html/.htaccess` routes SPA paths (`/blog/...`, `/admin`, `/confirm-subscription`, `/unsubscribe`) to `index.html` while allowing `/api/*` and `/uploads/*` to pass through to the Node.js Passenger app.

2. **Backend**:
   ```bash
   cd server
   npm run build
   ```
   Upload `server/app.js`, `server/package.json`, `server/package-lock.json`, `server/dist/`, and `server/prisma/` into `/home/<CPANEL_USER>/portfolio-api/`.

3. **Persistent Uploads**:
   Create `/home/<CPANEL_USER>/portfolio-uploads/blog` and `/home/<CPANEL_USER>/portfolio-uploads/testimonials`, and copy your migrated `server/uploads/blog/*` files into `/home/<CPANEL_USER>/portfolio-uploads/blog/`.

### B. Configure cPanel Node.js App
1. Open cPanel → **Setup Node.js App** → **Create Application**:
   - **Node.js version**: Select `20.x` or `22.x` (latest available LTS).
   - **Application mode**: `Production`
   - **Application root**: `portfolio-api`
   - **Application URL**: `japarmysholly.dev/api` (or configure Passenger proxy for `/api` & `/uploads`)
   - **Application startup file**: `app.js`
2. Click **Run NPM Install** inside the cPanel Node.js App UI (this builds native `argon2` and installs Prisma for CloudLinux).
3. Enter the virtual environment via cPanel Terminal / SSH and run Prisma migrations:
   ```bash
   source /home/<CPANEL_USER>/nodevenv/portfolio-api/20/bin/activate
   cd /home/<CPANEL_USER>/portfolio-api
   npx prisma generate
   npx prisma migrate deploy
   ```

### C. Production Environment Variables (`portfolio-api/.env` or cPanel Env Vars)
Never commit `.env` to Git. Set these values from your cPanel account:

```env
NODE_ENV=production
APP_URL=https://japarmysholly.dev
CORS_ORIGIN=https://japarmysholly.dev,https://www.japarmysholly.dev
UPLOAD_DIR=/home/<CPANEL_USER>/portfolio-uploads

# MySQL (from cPanel > MySQL Databases)
DATABASE_URL="mysql://<DB_USER>:<DB_PASS>@127.0.0.1:3306/<DB_NAME>?connection_limit=5&pool_timeout=20"

# Admin Auth (Argon2id hash generated via npm run admin:hash-password)
ADMIN_EMAIL="japarmysholly@gmail.com"
ADMIN_PASSWORD_HASH="<YOUR_ARGON2ID_HASH>"

# Strong random 32+ char secrets
SESSION_SECRET="<RANDOM_64_CHAR_HEX>"
CAPTCHA_SECRET="<RANDOM_64_CHAR_HEX>"
NEWSLETTER_API_SECRET="<RANDOM_64_CHAR_HEX>"

# Namecheap Hosting Email (SMTP) — verify exact hostname & port in cPanel > Email Accounts > Connect Devices
EMAIL_PROVIDER="smtp"
SMTP_HOST="<CPANEL_MAIL_SERVER_HOSTNAME>"
SMTP_PORT="465"
SMTP_SECURE="true"
SMTP_USER="insights@japarmysholly.dev"
SMTP_PASS="<MAILBOX_PASSWORD>"
SMTP_TLS_REJECT_UNAUTHORIZED="true"

# Namecheap Stellar Plus Rate Guard (200/hr domain cap)
EMAIL_HOURLY_LIMIT="180"
EMAIL_BATCH_SIZE="15"
NEWSLETTER_MAX_RETRIES="3"
CONFIRMATION_TOKEN_TTL_HOURS="24"

# Sender Addresses
NEWSLETTER_FROM_EMAIL="insights@japarmysholly.dev"
CONTACT_FROM_EMAIL="portfolio@japarmysholly.dev"
CONTACT_TO_EMAIL="japarmysholly@gmail.com"

# Optional Fallback (only if switching EMAIL_PROVIDER="resend")
RESEND_API_KEY=""
```

> **SMTP Hostname Verification**: In Namecheap cPanel → **Email Accounts** → click **Connect Devices** next to `insights@japarmysholly.dev`. Use the exact **Outgoing Server** hostname (typically `mail.japarmysholly.dev` or your server hostname like `serverXXX.web-hosting.com`) and **SMTP Port 465 (SSL/TLS)**. After saving, sign in to `/admin` → **Campaigns** → click **Check SMTP Health** to verify live authentication.

---

## 3. cPanel Cron Job for Newsletter Queue Processing

Open cPanel → **Cron Jobs** and create a job running **every 10 minutes** (`*/10 * * * *`):

### Option A (Recommended — Direct Node.js CLI, no HTTP timeout)
```bash
/home/<CPANEL_USER>/nodevenv/portfolio-api/20/bin/node /home/<CPANEL_USER>/portfolio-api/dist/scripts/processNewsletterQueue.js >> /home/<CPANEL_USER>/logs/newsletter-cron.log 2>&1
```
*(Replace `20` with the exact Node.js version directory shown in cPanel → Setup Node.js App.)*

### Option B (HTTP Trigger via `curl`)
```bash
/usr/bin/curl -fsS -X POST -H "x-newsletter-secret: <YOUR_NEWSLETTER_API_SECRET>" https://japarmysholly.dev/api/newsletter/process-queue >> /home/<CPANEL_USER>/logs/newsletter-cron.log 2>&1
```

With `EMAIL_BATCH_SIZE=15` every 10 minutes, the queue sends at most **90 emails/hour** smoothly (well under the 200/hr Namecheap Stellar Plus cap), while `EMAIL_HOURLY_LIMIT=180` acts as a hard database-enforced ceiling even if triggered manually from `/admin`.

---

## 4. Porkbun DNS Configuration (Keep Domain at Porkbun)

> **Important**: Do **not** change Porkbun nameservers away from Porkbun if you want to manage DNS at Porkbun, and do **not** delete existing working MX records before verifying them in Namecheap cPanel. Copy the exact values from your Namecheap cPanel before applying any live DNS change.

### Where to Find Your Exact Namecheap Values
1. **Shared Server IP**: cPanel right sidebar → **Shared IP Address**.
2. **MX / Email Routing**: cPanel → **Email Routing** (set `japarmysholly.dev` to **Local Mail Exchanger**) and cPanel → **Zone Editor** (inspect existing MX & `mail` A record).
3. **SPF & DKIM**: cPanel → **Email Deliverability** → click **Manage** next to `japarmysholly.dev`. Copy the exact **DKIM (`default._domainkey`)** TXT value and **SPF** TXT value shown by cPanel.

### Records to Configure in Porkbun → Domain Management → DNS Records

| Type | Host | Value | Priority / TTL | Notes |
|---|---|---|---|---|
| **A** | `@` (root) | `<NAMECHEAP_SHARED_IP>` | 600 | Points `japarmysholly.dev` to Namecheap Stellar Plus |
| **CNAME** | `www` | `japarmysholly.dev` | 600 | Points `www.japarmysholly.dev` to apex |
| **A** | `mail` | `<NAMECHEAP_SHARED_IP>` | 600 | Required for `mail.japarmysholly.dev` SMTP/IMAP/MX |
| **MX** | `@` | `mail.japarmysholly.dev` *(or exact MX shown in Namecheap cPanel if using Private Email / Jellyfish)* | Priority `0` (or match cPanel) | Preserves existing Namecheap mailboxes |
| **TXT (SPF)** | `@` | Exact SPF record from cPanel **Email Deliverability** (e.g. `v=spf1 +a +mx include:spf.web-hosting.com ~all`) | 600 | Authorizes Namecheap outgoing mail servers |
| **TXT (DKIM)** | `default._domainkey` | Exact `v=DKIM1; k=rsa; p=...` value from cPanel **Email Deliverability** | 600 | Cryptographically signs outgoing emails |
| **TXT (DMARC)** | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:postmaster@japarmysholly.dev; sp=quarantine; adkim=r; aspf=r` | 600 | Start with `p=none` for 1 week to verify, then move to `p=quarantine` |

### SSL / HTTPS Configuration
1. Once the `A` record (`@`), `CNAME` (`www`), and `A` (`mail`) have propagated (verify with `nslookup japarmysholly.dev`), open Namecheap cPanel → **SSL/TLS Status** (AutoSSL) and click **Run AutoSSL**.
2. AutoSSL will automatically issue free Let's Encrypt / Sectigo certificates covering `japarmysholly.dev`, `www.japarmysholly.dev`, and `mail.japarmysholly.dev` (which also secures SMTP TLS on port 465).
3. Enable **Force HTTPS Redirect** in cPanel → **Domains** (or via `.htaccess`) once AutoSSL is active.
