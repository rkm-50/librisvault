# LibrisVault — Operations & Production Runbook

## 1. Live Deployment Architecture (Free Starter Tier)
- **Live Custom Domain:** https://librisvault.cloud.run
- **Backup URL:** https://librisvault-787846860910.asia-southeast1.run.app
- **GCP Project:** `funky-rainfall-q07pf` (region `asia-southeast1`)
- **Cloud Run Service:** `librisvault` (`--max=1 --no-cpu-boost`)
- **Database:** Firestore Enterprise `librisvault-db`
- **Catalog:** 28 curated featured titles in Firestore + 4,761 verified HD-cover (`-L.jpg`) titles bundled in `data/top-indian-books-1000.json` (lazy-synced to Firestore on first borrow, hold, bookmark, review, or edit; gzipped & ETag cached).

## 2. Razorpay Payment Gateway Setup (Optional — Direct UPI QR Works Without Keys)
Once you have Razorpay API keys (Test or Live), set these 3 environment variables on Cloud Run:
- `RAZORPAY_KEY_ID` — Razorpay Key ID
- `RAZORPAY_KEY_SECRET` — Razorpay Key Secret (used to create orders & verify HMAC checkout signatures)
- `RAZORPAY_WEBHOOK_SECRET` — Webhook secret configured in Razorpay Dashboard

Configure your Razorpay Webhook to:
- **URL:** `https://librisvault.cloud.run/api/payments/razorpay/webhook`
- **Events:** `payment.captured`, `order.paid`, `payment.failed`

Example update command (run from your authenticated terminal):
```bash
gcloud run services update librisvault \
  --project=funky-rainfall-q07pf \
  --region=asia-southeast1 \
  --set-env-vars="RAZORPAY_KEY_ID=YOUR_KEY,RAZORPAY_KEY_SECRET=YOUR_SECRET,RAZORPAY_WEBHOOK_SECRET=YOUR_WEBHOOK_SECRET"
```
Once set, **Pay Instantly (Razorpay)** automatically activates inside the Pay Fine modal and the Admin Settings badge switches to **Razorpay Live**.

## 3. Reminders (Zero External API Cost)
In **Overview & UPI → Due & Overdue Reminders**, every overdue loan, unpaid fine, or book due within 3 days includes:
- **WhatsApp** one-click pre-filled message (`wa.me`, auto-formats 10-digit Indian mobile numbers with `91`)
- **Email** one-click pre-filled `mailto:` link
- **Copy** button for SMS or manual follow-up

## 4. Backups (In-App & CLI)
- **One-click UI backup:** **Overview & UPI → Export Reports → Full JSON Backup** downloads a timestamped JSON snapshot of all 14 collections (`GET /api/admin/backup`, admin-only).
- **Spreadsheet exports:** Books CSV, Loans CSV, and Members CSV (formula-injection protected).
- **CLI backup:** With Google Cloud Application Default Credentials configured locally:
  ```bash
  node scripts/backup-firestore.mjs
  ```
  Writes `backups/librisvault-backup-<timestamp>.json` (excluded from Git and Cloud Run uploads).

## 5. Health Check, Monitoring & Security Verification
- **Health endpoint:** `GET https://librisvault.cloud.run/api/health`
  Returns `status`, `version`, `uptimeSec`, `memoryMb`, `catalogTitles`, and ISO timestamp.
- **Error telemetry:** Admins can inspect the bounded 5xx ring buffer at `GET /api/admin/errors`. Set optional `ERROR_WEBHOOK_URL` (`https://...`) on Cloud Run to forward 5xx alerts to Slack/Discord/PagerDuty/Sentry relay.
- **Rate Limits:** Per-IP sliding window (`trust proxy = 1`) — `180 req/min` reads, `60 req/min` writes, `15 req/min` auth, `5 req/min` SaaS inquiries (`429` + `Retry-After`).
- **Headers & CSRF:** CSP (`default-src 'self'`, Razorpay, Firebase Auth, Open Library, Google Fonts), HSTS, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `X-Permitted-Cross-Domain-Policies: none`, `Permissions-Policy` (camera self, Razorpay payment origin), `COOP: same-origin-allow-popups`, `X-Request-Id`, and cross-origin CSRF rejection on state-changing `/api/*` calls.
- **DPDP Act 2023 Self-Service:** `GET /api/me/export` (JSON download excluding secrets) and `POST /api/me/delete` (blocks active loans/unpaid fines, erases credentials & private profile, anonymizes public profile).
- **SEO & Discovery:** `public/robots.txt`, `public/sitemap.xml`, OpenGraph/Twitter meta tags, and JSON-LD `SoftwareApplication` schema in `index.html`.

## 6. Safe Redeploy Checklist (Starter Tier)
1. `bun install && npm test && npm run build && node --check server.js`
2. `rm -rf node_modules bun.lock && bun install --production`
3. Deploy keeping `--no-build --base-image=nodejs22 --run-upload --max=1 --no-cpu-boost`.

## 7. Scaling & Go-Live Checklist Beyond Starter Tier
When launching to paying institutions, consider:
- **Custom Domain & SSL:** Attach a dedicated `.in`/`.com` domain with managed HTTPS certificate.
- **Staging vs. Production:** Run a separate `librisvault-staging` Cloud Run service & Firestore database for QA.
- **Autoscaling & Uptime:** Link Cloud Billing to enable `--max=5+` / min instances, Cloud Monitoring Uptime Check on `/api/health`, and scheduled Firestore PITR / Cloud Storage backups.
- **Transactional Email:** Add a provider (e.g., Resend / Postmark / SES) for automated welcome emails, payment receipts, and self-service password resets.
- **GST Invoicing & Subscriptions:** Configure your GSTIN in Admin Settings and connect Razorpay Subscriptions / Billing for automated annual SaaS renewals & dunning.
