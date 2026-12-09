# Porkbun DNS Configuration for `japarmysholly.dev` → Namecheap Stellar Plus

Your domain **`japarmysholly.dev`** remains registered at **Porkbun** with Porkbun as your authoritative DNS provider. Do **not** change Porkbun nameservers or transfer the domain.

---

## 1. Confirm Your Exact Namecheap Shared IP

1. Log in to Namecheap **cPanel**.
2. In the right-hand **General Information** panel, copy the exact **Shared IP Address**.
   - *(Note: Verify this directly in cPanel; do not guess it or confuse it with outbound SMTP relay IPs.)*

---

## 2. Minimum Website DNS Changes in Porkbun

Only perform this cutover **after** the frontend (`client/dist/`), backend (`portfolio-api`), MySQL database, and uploads are staged on Namecheap.

In **Porkbun → Domain Management → DNS Records**, update ONLY the website records:

| Type | Host | Value | TTL | Purpose |
|---|---|---|---|---|
| `A` | *(blank / `@`)* | `<NAMECHEAP_SHARED_IP_FROM_CPANEL>` | 600 | Points `japarmysholly.dev` to Namecheap |
| `CNAME` | `www` | `japarmysholly.dev` | 600 | Points `www.japarmysholly.dev` to apex |

---

## 3. Records to PRESERVE Untouched (Email & Deliverability)

Do **not** delete or overwrite your existing working email records in Porkbun:
- **MX** records for `japarmysholly.dev` (Namecheap cPanel mailbox `info@japarmysholly.dev`)
- **SPF** (`TXT` on `@` — already passing Namecheap Email Deliverability)
- **DKIM** (`TXT` on `default._domainkey` — already passing Namecheap Email Deliverability)
- **DMARC** (`TXT` on `_dmarc`)
- Any `mail` or unrelated DNS records

---

## 4. SSL / HTTPS Verification After Cutover

1. Confirm propagation:
   ```powershell
   nslookup japarmysholly.dev
   nslookup www.japarmysholly.dev
   ```
2. Open Namecheap **cPanel → SSL/TLS Status** → click **Run AutoSSL** to issue/verify HTTPS certificates for `japarmysholly.dev` and `www.japarmysholly.dev`.
3. Verify `https://japarmysholly.dev`, `https://www.japarmysholly.dev`, and `https://japarmysholly.dev/api/health` load over HTTPS with valid certificates and zero mixed-content warnings.
