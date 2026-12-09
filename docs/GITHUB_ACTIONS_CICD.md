# GitHub Actions CI/CD Guide — `japarmysholly/sholly.dev` → Namecheap Stellar Plus

This guide explains how to configure, run, monitor, and roll back automated deployments from GitHub Actions to **Namecheap Stellar Plus** over SSH (`rsync` + SSH key authentication).

## Workflows Included

1. **Frontend** — `.github/workflows/deploy-frontend.yml`
   - **Trigger**: Automatic on pushes to `main` touching `client/**` (and manual `workflow_dispatch`).
   - **Target**: `/home/bnbglkxq/japarmysholly.dev/`
   - **Protections**: Runs `npm ci`, `npm run typecheck`, `npm run build`, scans `client/dist/assets/*.js` for leaked secrets, and preserves live `.htaccess`, `api/`, `uploads/`, `.well-known/`, and `cgi-bin/`.
2. **Backend** — `.github/workflows/deploy-backend.yml`
   - **Trigger**: Manual only (`workflow_dispatch`) with explicit toggles for `run_npm_install` (default `true`) and `run_prisma_migrate` (default `false`).
   - **Target**: `/home/bnbglkxq/portfolio-api/`
   - **Protections**: Runs `npm ci`, `prisma validate`, `npm run build`, and `npm test` before syncing; preserves production `.env`, `node_modules/`, `public/`, `tmp/`, `uploads/`, `.htaccess`, and `logs/`; generates Linux x64 Prisma client; restarts Phusion Passenger via `tmp/restart.txt`; verifies `https://japarmysholly.dev/api/health`.

---

## 1. Enable SSH Access in Namecheap cPanel

1. Log in to Namecheap **cPanel** (`premium82.web-hosting.com`).
2. Open **Manage Shell** (under *Exclusive for Namecheap Customers* or *Security*).
3. Turn **Enable SSH access** **ON** (port `21098` on Namecheap Stellar Plus — verified open on `premium82.web-hosting.com`).

---

## 2. Generate & Install a Dedicated SSH Deploy Key

Generate a dedicated passwordless Ed25519 key locally (used **only** by GitHub Actions — never commit the private key to Git):

```powershell
ssh-keygen -t ed25519 -C "github-actions-sholly-dev" -f "$HOME\.ssh\namecheap_deploy_ed25519" -N ""
```

Install the **public** key (`namecheap_deploy_ed25519.pub`) in Namecheap cPanel:
1. Open **cPanel → SSH Access → Manage SSH Keys → Import Key**.
2. Paste the contents of `$HOME\.ssh\namecheap_deploy_ed25519.pub` into the **Public Key** box (leave Private Key empty) and click **Import**.
3. Back in **Manage SSH Keys**, click **Manage** next to the imported key and click **Authorize**.
4. Test SSH from your local terminal before adding the key to GitHub:
   ```powershell
   ssh -i "$HOME\.ssh\namecheap_deploy_ed25519" -p 21098 bnbglkxq@premium82.web-hosting.com "ls -la /home/bnbglkxq/portfolio-api /home/bnbglkxq/japarmysholly.dev"
   ```

---

## 3. Add GitHub Repository Secrets

Open **GitHub → `japarmysholly/sholly.dev` → Settings → Secrets and variables → Actions → New repository secret** and add these secrets:

| Secret Name | Required | Value |
|---|---|---|
| `NAMECHEAP_HOST` | Yes | `premium82.web-hosting.com` |
| `NAMECHEAP_SSH_USER` | Yes | `bnbglkxq` |
| `NAMECHEAP_SSH_PORT` | Yes | `21098` |
| `NAMECHEAP_SSH_PRIVATE_KEY` | Yes | Full contents of your SSH private key file (e.g. `github_actions_deploy`) |
| `NAMECHEAP_SSH_PASSPHRASE` | **Optional** | Only needed if your private key has a passphrase. **Do not create this secret** if your key has no passphrase. |

*(Never store `.env`, `DATABASE_URL`, `SMTP_PASS`, or `ADMIN_PASSWORD_HASH` in GitHub — your production `.env` stays privately on Namecheap at `/home/bnbglkxq/portfolio-api/.env` with `0600` permissions.)*

---

## 4. Commit & Push Latest Code to `main` (Prerequisite)

Before enabling live CI/CD, verify `git status` locally so the new `client/`, `server/`, `docs/`, and `.github/workflows/` directories are committed to `main` (confirm `.env`, `backups/`, `deployment/`, `client/dist/`, `server/dist/`, and `server/uploads/` are ignored):

```powershell
git status
git add .gitignore package.json client server docs scripts .github
git commit -m "Add React/Vite + Express/MySQL portfolio and GitHub Actions CI/CD"
git push origin main
```

---

## 5. Running & Monitoring Deployments

- **Frontend**: Automatically deploys whenever changes in `client/` are pushed to `main`. Monitor live logs under **GitHub → Actions → Deploy Frontend to Namecheap**.
- **Backend**: Go to **GitHub → Actions → Deploy Backend to Namecheap (Manual)** → click **Run workflow**:
  - Keep `run_npm_install = true` when `server/package.json` or Prisma changed.
  - Keep `run_prisma_migrate = false` unless you deliberately added a new Prisma migration and backed up the production MySQL database first.
- Every run automatically verifies HTTP `200` on `https://japarmysholly.dev/` (frontend) or `https://japarmysholly.dev/api/health` (backend).

---

## 6. Rolling Back a Failed Deployment

### Frontend Rollback
1. **Via Git**: Revert the breaking commit on `main` (`git revert <commit_sha> && git push origin main`) — GitHub Actions automatically rebuilds and redeploys the previous working bundle.
2. **Manual emergency fallback**: Extract your pre-deployment backup archive into `/home/bnbglkxq/japarmysholly.dev/` in cPanel File Manager.

### Backend Rollback
1. **Via Git**: Revert the breaking commit on `main`, push, and manually trigger **Deploy Backend to Namecheap (Manual)** (`run_prisma_migrate = false`).
2. **Manual emergency fallback**: Re-extract `deployment/namecheap-backend.zip` into `/home/bnbglkxq/portfolio-api/` (preserving `.env`), run `touch /home/bnbglkxq/portfolio-api/tmp/restart.txt`, and verify `https://japarmysholly.dev/api/health`.
3. **Database rollback** *(only if a schema migration caused issues)*: Restore your pre-migration MySQL dump from **cPanel → Backup** or `gunzip < backup.sql.gz | mysql -u bnbglkxq_portfolio -p bnbglkxq_portfolio`.
