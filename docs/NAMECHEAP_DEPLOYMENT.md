# Namecheap Stellar Plus Deployment Guide — `japarmysholly.dev`

**Authoritative Guide** (reconciled with current codebase: Argon2id cookie/CSRF admin auth, Namecheap SMTP `premium82.web-hosting.com:465`, white-background email templates + inline logo, double opt-in, MySQL newsletter queue + cPanel Cron, dark-default + warm-light theme).

---

## 1. Pre-Deployment Backup & Rollback Plan

1. **Identify the exact document root** for `japarmysholly.dev` in Namecheap **cPanel → Domains** (do **not** assume `public_html` if other sites exist in the same account).
2. **Back up existing files** in cPanel **File Manager** by compressing the current document root into a `.zip` stored outside the document root (e.g., `/home/<CPANEL_USER>/backups/pre-deploy-site.zip`).
3. **Back up any existing cPanel MySQL databases** via **cPanel → Backup → Download a MySQL Database Backup**.
4. **Preserve all existing mailboxes & email DNS** (`info@japarmysholly.dev`, MX, SPF, DKIM, DMARC) and keep your original Next.js + Supabase backup untouched until production verification is 100% complete.
5. **Rollback**: To revert at any time, restore the pre-deploy `.zip` into the `japarmysholly.dev` document root and revert the Porkbun `A`/`www` records to their previous values.

---

## 2. Production MySQL Database & Local Data Migration

1. In **cPanel → MySQL® Databases**:
   - Create a dedicated database (e.g., `<CPANEL_USER>_portfolio`).
   - Create a dedicated database user with a strong random password (URL-encode special characters in `DATABASE_URL` or use alphanumeric characters).
   - Grant **ALL PRIVILEGES** on `<CPANEL_USER>_portfolio` to that user.
2. Upload your local backup JSON (`backups/local-mysql-export-*.json`) to `/home/<CPANEL_USER>/portfolio-api/local-mysql-export.json` (private directory outside the document root).
3. Inside the cPanel Node.js virtual environment (after Step 3 below), run:
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   node dist/scripts/importLocalExport.js /home/<CPANEL_USER>/portfolio-api/local-mysql-export.json
   ```
4. Verify the printed `sourceCounts` match `destinationCounts` (`blogPosts: 5`, `projects: 3`, `testimonials: 1`, `subscribers: 1`, `newsletterCampaigns: 0`, `newsletterDeliveries: 0`), then delete `local-mysql-export.json` from the server.
   - **Safety**: `importLocalExport.js` preserves all IDs, slugs, timestamps, subscriber confirmation status, and `unsubscribeToken` values, and **never sends any emails**.

---

## 3. Deploy Express Backend (`/home/<CPANEL_USER>/portfolio-api/`)

1. Upload to `/home/<CPANEL_USER>/portfolio-api/` (outside the web document root):
   - `server/app.js`
   - `server/package.json` & `server/package-lock.json`
   - `server/dist/`
   - `server/prisma/`
   - `server/assets/` (contains `logo-full-dark.png` for inline CID email logos)
   - *(Do **not** upload `node_modules/` or your local `.env`.)*
2. Create persistent uploads directory outside all build folders:
   - `/home/<CPANEL_USER>/portfolio-uploads/blog/`
   - `/home/<CPANEL_USER>/portfolio-uploads/testimonials/`
   - Upload all `22` files from `server/uploads/blog/` into `/home/<CPANEL_USER>/portfolio-uploads/blog/`.
   - Symlink persistent uploads into the website document root so Apache serves `/uploads/blog/*` cleanly while Express writes to `UPLOAD_DIR`:
     ```bash
     ln -s /home/<CPANEL_USER>/portfolio-uploads /home/<CPANEL_USER>/<DOC_ROOT>/uploads
     ```
3. In **cPanel → Setup Node.js App → Create Application**:
   - **Node.js version**: `20.x` or `22.x` LTS (match available version on your server)
   - **Application mode**: `Production`
   - **Application root**: `portfolio-api`
   - **Application URL**: `japarmysholly.dev/api`
   - **Application startup file**: `app.js`
4. Configure all production environment variables in the Setup Node.js App UI (see `docs/ENVIRONMENT_AND_MAINTENANCE.md` — use `SMTP_HOST=premium82.web-hosting.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=info@japarmysholly.dev`, `UPLOAD_DIR=/home/<CPANEL_USER>/portfolio-uploads`).
5. Click **Run NPM Install** in cPanel (compiles native `argon2` for CloudLinux), activate the virtualenv via cPanel Terminal, run `npx prisma generate` and `npx prisma migrate deploy`, then click **Restart**.
6. Verify: `https://japarmysholly.dev/api/health` returns `{"status":"ok","database":"connected",...}`.

---

## 4. Deploy React Frontend (`client/dist/`)

1. Upload the contents of `client/dist/` (including `.htaccess`, `logo-full.png`, `logo-full-dark.png`, `logo-mark.png`, `logo-mark-dark.png`, `sholly-cutout.png`, `resume.pdf`) into the dedicated `japarmysholly.dev` document root.
2. Confirm no `.env`, source files, or `node_modules` are placed inside the document root.

---

## 5. cPanel Cron Job for Newsletter Queue (Respects 200/hr Limit)

In **cPanel → Cron Jobs**, schedule **every 10 minutes** (`*/10 * * * *`):
```bash
/home/<CPANEL_USER>/nodevenv/portfolio-api/20/bin/node /home/<CPANEL_USER>/portfolio-api/dist/scripts/processNewsletterQueue.js >> /home/<CPANEL_USER>/logs/newsletter-cron.log 2>&1
```
*(Replace `20` with your selected Node.js version directory.)*

- Respects `EMAIL_HOURLY_LIMIT=180` and `EMAIL_BATCH_SIZE=15` (staying safely under Namecheap's 200 emails/hour/domain limit).
- Auto-recovers stale `processing` rows after Passenger restarts.
