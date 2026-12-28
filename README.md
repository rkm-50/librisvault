# LibrisVault

**Modern, Multi-Library Commercial Library Management System (SaaS)** built for Indian schools, colleges, universities, and reading rooms — featuring a **4,761+ verified HD-cover book catalog**, self-service barcode/QR circulation kiosk, smart holds & renewals, e-commerce-style borrow cart, **Razorpay & UPI QR verified payments**, study room booking, digital archives, role-based access control, bilingual **English / हिन्दी** UI, and **DPDP Act 2023** compliance.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-librisvault.cloud.run-1e4d3b?style=for-the-badge)](https://librisvault.cloud.run)
[![Stack](https://img.shields.io/badge/Stack-React%2019%20%7C%20MUI%209%20%7C%20Node.js%2022%20%7C%20Firestore-b47b2b?style=for-the-badge)](#tech-stack)
[![Tests](https://img.shields.io/badge/Tests-18%2F18%20Passing-1e6047?style=for-the-badge)](#testing)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](./LICENSE)
[![Compliance](https://img.shields.io/badge/DPDP%20Act%202023-Ready-16392c?style=for-the-badge)](#security--compliance)

---

## Live Links

- **Production App:** https://librisvault.cloud.run
- **Backup Cloud Run URL:** https://librisvault-787846860910.asia-southeast1.run.app
- **Health Endpoint:** https://librisvault.cloud.run/api/health
- **Sitemap:** https://librisvault.cloud.run/sitemap.xml

---

## Key Features

### Catalog & HD Covers
- **4,761 verified HD-cover titles** bundled in `data/top-indian-books-1000.json` (+ 28 curated featured titles in Firestore, lazy-materialized on first borrow/hold/bookmark/review/edit).
- **100% HD (`-L.jpg?default=false`) Open Library covers** with an **ambient blurred stage** (`object-fit: contain` + paper drop shadow), zero cropped titles, `1×1` placeholder rejection, automatic `-M.jpg` fallback, and concurrency-limited progressive loading.
- Zero coverless titles — dead 404 entries are automatically excluded from catalog responses.
- Instant search (title, author, ISBN, category, shelf code) with `/` keyboard shortcut, category chips, availability filter, sorting, and **Grid / Table** views.
- Reader reviews, star ratings, personal reading list bookmarks, and notes.

### Circulation, Kiosk, Renewals & Holds
- **Self-Service Check-In / Out Kiosk** with barcode/ISBN lookup, batch checkout, and QR member card support.
- **No double-issuing** — atomic Firestore transactions enforce copy availability, active-loan limits, and duplicate-copy guards.
- **Smart Loan Renewals** — up to **2 renewals** (+7 days each), safely validated server-side:
  - Only active `issued` loans with valid non-overdue due dates can be renewed.
  - Blocks renewal if reading fees or overdue fines are unpaid.
  - Blocks renewal if *another* student holds a `waiting` or `ready` reservation (while ignoring the borrower's own hold).
  - Returns exact `newDueDate` and immediately syncs UI state.
- **Automated Holds Queue** — returning a book automatically promotes waiting reservations to `ready` and protects held copies from cart checkout.

### Borrow Bag (Cart), Coupons & Verified Payments
- **E-Commerce-style Borrow Bag** with selectable durations (`7 / 14 / 21 / 30 days`) and live fee breakdown.
- **`WELCOME10` (₹10 discount coupon)** automatically issued to every new member upon signup and applicable to reading fees or fines.
- **Razorpay Gateway Integration** — server-side order creation, HMAC SHA-256 signature verification, and webhook handler (`payment.captured`, `order.paid`, `payment.failed`) for instant verified receipts.
- **Direct UPI QR + 12-Digit UTR Fallback** — works out of the box even without gateway keys, with librarian verification & rejection workflow.
- Printable payment and circulation receipts (`ReceiptModal`).

### Campus Spaces, Digital Vault & Acquisitions
- **Study Rooms & Quiet Pods** — 5 seeded study spaces with 5 daily time slots (`09:00–11:00` to `18:00–20:00`), date picker, conflict-free booking, cancellation, and inline retry UI.
- **Digital Vault** — open-access e-books, journals, and research archives with click tracking and staff CRUD.
- **Book Requests & Wishlist** — members suggest titles and upvote requests; staff manage acquisition status (`pending → approved → ordered → available → declined`).

### Multi-Library SaaS, Admin Desk & Localization
- **Multi-Library Tenant Support** via `X-Library-Id` header with per-library branding, fine rules, loan limits, and UPI settings.
- **Server-Verified RBAC** — `student`, `librarian` (`isStaff`), and `admin` roles verified on every protected API endpoint.
- **Admin Desk (`Overview & UPI`)** — KPI dashboard, payment verification queue, one-click WhatsApp / Email / SMS due reminders, **Bulk CSV Import** (books & members), **CSV / Full JSON Backup Export**, audit logs, and SaaS pilot inquiry tracker.
- **Bilingual UI** — instant **English / हिन्दी** toggle across core catalog and SaaS landing/pricing/FAQ views.
- **Public SaaS Landing & Pricing** — 14-day free trial + annual institutional tiers, pilot request form, bilingual Accordion FAQ, SEO meta/OpenGraph/Twitter tags, JSON-LD `SoftwareApplication` schema, `robots.txt`, and `sitemap.xml`.
- **Responsive Design & Hash Routing** — Material UI v9 light/dark theme, desktop/mobile responsive layout (390px+ tested), and URL hash routing (`#catalog`, `#kiosk`, `#loans`, `#holds`, `#rooms`, `#digital`, `#requests`, `#reading-list`, `#admin`, `#pricing`, `#profile`).

---

## Architecture & Workflow

![LibrisVault End-to-End Workflow](./docs/architecture-workflow.jpg)

```mermaid
flowchart LR
  U["Student / Librarian / Admin"] --> FE["React 19 + MUI 9 SPA (Vite)"]
  FE --> API["Express 4 API (Cloud Run, Node.js 22)"]
  API --> AUTH["Firebase Auth + scrypt Session Tokens"]
  API --> DB["Cloud Firestore (librisvault-db)"]
  API --> RZP["Razorpay Orders + HMAC Webhook"]
  FE --> OL["Open Library Covers API (-L.jpg HD)"]
  API --> OPS["Audit Logs · Backups · /api/admin/errors"]
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Material UI (`@mui/material` v9, `@mui/icons-material` v9), Emotion, Vite 6, `qrcode` |
| **Backend** | Node.js 22 (ESM), Express 4 |
| **Auth & Database** | Firebase Admin SDK 13, Firebase Client SDK 11, Cloud Firestore (`librisvault-db`), scrypt password hashing + HMAC session tokens |
| **Payments** | Razorpay Orders / HMAC Verification / Webhooks + Direct UPI QR / UTR |
| **Covers & Metadata** | Open Library Covers/Search API (`-L.jpg?default=false` HD with `-M.jpg` fallback) + compressed category fallbacks |
| **Hosting & Runtime** | Google Cloud Run (`asia-southeast1`), stateless container with gzip + ETag catalog caching |
| **Testing** | Node.js built-in test runner (`node --test test/*.test.js`) with in-memory mock Firestore & Auth |

---

## Project Structure

```text
librisvault/
├── .github/
│   ├── ISSUE_TEMPLATE/          # Bug report & feature request templates
│   ├── workflows/ci.yml         # Automated test, build & syntax-check workflow
│   └── pull_request_template.md
├── data/
│   ├── curated-covers.json      # Optional cover overrides
│   └── top-indian-books-1000.json # 4,761 verified HD-cover bundled catalog entries
├── docs/
│   └── architecture-workflow.jpg
├── public/
│   ├── images/                  # Compressed hero & fallback category covers
│   ├── favicon.svg
│   ├── manifest.json
│   ├── robots.txt
│   └── sitemap.xml
├── scripts/
│   └── backup-firestore.mjs     # CLI Firestore full snapshot backup script
├── server/
│   ├── auth.js                  # Session tokens, role cache, RBAC middleware
│   ├── config.js                # Firebase config, defaults, seed books/rooms/digital vault
│   └── utils.js                 # Sanitizers, serializers, coupons, Razorpay & scrypt helpers
├── src/
│   ├── components/              # 21 modular MUI views & dialogs
│   │   ├── AdminDeskView.jsx
│   │   ├── AuthModal.jsx
│   │   ├── BookCover.jsx        # HD ambient stage + concurrency-limited loader
│   │   ├── BookDetailDrawer.jsx
│   │   ├── BookModal.jsx
│   │   ├── BookReviewsSection.jsx
│   │   ├── CartDrawer.jsx
│   │   ├── CirculationDeskView.jsx
│   │   ├── CookieBanner.jsx     # GDPR / DPDP storage consent banner
│   │   ├── CsvImportModal.jsx
│   │   ├── DigitalVaultView.jsx
│   │   ├── ErrorBoundary.jsx
│   │   ├── LegalModal.jsx       # Privacy, Terms, AUP, Refund & Help
│   │   ├── LoansView.jsx
│   │   ├── NotificationsBell.jsx
│   │   ├── ProfileView.jsx      # QR card, password change, DPDP export & delete
│   │   ├── ReceiptModal.jsx
│   │   ├── RequestsView.jsx
│   │   ├── SaasLandingView.jsx  # Pricing, pilot form & bilingual FAQ
│   │   ├── StudyRoomsView.jsx
│   │   └── UpiPaymentModal.jsx
│   ├── lib/
│   │   ├── api.js               # Typed fetch wrapper with auth & X-Library-Id
│   │   ├── covers.js            # HD Open Library cover search & ISBN lookup
│   │   └── firebase.js
│   ├── App.jsx
│   ├── index.css
│   ├── main.jsx
│   └── theme.js                 # Custom Fraunces + Plus Jakarta Sans MUI theme
├── test/
│   └── app.test.js              # 18 automated API, RBAC, renewal, payment & DPDP tests
├── firestore.rules              # Firestore security rules
├── firebase-applet-config.json  # Public Firebase web config
├── index.html                   # SEO, OpenGraph, Twitter & JSON-LD schema
├── OPERATIONS.md                # Production deployment & ops runbook
├── server.js                    # Express API server & static SPA host
└── vite.config.js
```

---

## Local Development Setup

### Prerequisites
- **Node.js 22+** (or Bun 1.2+)
- A Firebase / Google Cloud project with **Cloud Firestore** enabled (or run the full automated suite offline via `npm test`, which uses an in-memory mock Firestore & Auth).

### Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/rkm-50/librisvault.git
cd librisvault

# 2. Install dependencies
npm install

# 3. Run the automated test suite (no external database required)
npm test

# 4. Build the frontend bundle
npm run build

# 5. Start the production server (or run `npm run dev` for Vite HMR)
npm start
```

Server starts at `http://localhost:8080` by default (override with `PORT`).

### Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | HTTP listen port (default: `8080`) |
| `ADMIN_EMAIL` | Recommended | Email granted primary `admin` privileges (never hardcode personal emails) |
| `RAZORPAY_KEY_ID` | Optional | Razorpay API Key ID (direct UPI QR works without keys) |
| `RAZORPAY_KEY_SECRET` | Optional | Razorpay API Key Secret for order creation & HMAC verification |
| `RAZORPAY_WEBHOOK_SECRET` | Optional | Razorpay Webhook secret for `/api/payments/razorpay/webhook` |
| `ERROR_WEBHOOK_URL` | Optional | HTTPS webhook endpoint to forward 5xx server error alerts |

> **Security Note:** Never commit `.env` files, API secrets, or service-account keys. Configure production variables in Cloud Run or your secret manager.

---

## REST API Reference

| Group | Endpoints |
| --- | --- |
| **Health & Catalog** | `GET /api/health`, `GET /api/catalog`, `GET /api/settings`, `GET /api/libraries`, `POST /api/libraries` *(admin)* |
| **Auth & Session** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/change-password`, `GET /api/auth/me`, `POST /api/session/bootstrap` |
| **Member & DPDP** | `GET /api/me/state`, `PUT /api/profile`, `GET /api/me/export`, `POST /api/me/delete`, `POST/PATCH/DELETE /api/me/reading-list` |
| **Books & Reviews** | `POST /api/books` *(staff)*, `PUT/DELETE /api/books/:id` *(staff)*, `POST /api/books/:id/ensure`, `POST /api/books/bulk-import` *(staff)*, `GET/POST /api/books/:id/reviews`, `DELETE /api/reviews/:id` |
| **Circulation & Cart** | `POST /api/loans/checkout`, `POST /api/loans/batch-checkout`, `POST /api/loans/:id/return`, `POST /api/loans/:id/renew`, `POST /api/loans/:id/pay-fine`, `GET /api/coupons/me`, `POST /api/coupons/apply-fine`, `POST /api/cart/checkout` |
| **Reservations** | `POST /api/reservations`, `POST /api/reservations/:id/cancel`, `POST /api/reservations/:id/fulfill` *(staff)* |
| **Payments** | `POST /api/payments/upi-submit`, `POST /api/payments/:id/verify` *(staff)*, `POST /api/payments/razorpay/order`, `POST /api/payments/razorpay/verify`, `POST /api/payments/razorpay/webhook` |
| **Campus Features** | `GET /api/rooms`, `POST /api/rooms/:id/book`, `POST /api/room-bookings/:id/cancel`, `GET/POST/DELETE /api/digital-resources`, `POST /api/digital-resources/:id/open`, `GET/POST/DELETE /api/requests`, `POST /api/requests/:id/upvote`, `PATCH /api/requests/:id` *(staff)* |
| **Admin & SaaS** | `GET /api/admin/overview`, `PUT /api/admin/settings`, `POST /api/admin/users/:uid/role`, `POST /api/members/bulk-import`, `GET /api/admin/audit-logs`, `GET /api/admin/errors`, `GET /api/admin/backup`, `GET /api/admin/backups`, `POST /api/admin/backups/run`, `POST /api/saas/inquiries`, `GET /api/admin/inquiries` |

---

## Security & Compliance

- **HTTP Hardening:** `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `X-Permitted-Cross-Domain-Policies: none`, and correlation `X-Request-Id`.
- **CSRF Defense:** Origin/Host mismatch rejection (`HTTP 403`) on state-changing `/api/*` requests (excluding signed Razorpay webhooks).
- **Rate Limiting:** Per-IP sliding-window limits (`trust proxy = 1`) — `180/min` reads, `60/min` writes, `15/min` auth, `5/min` SaaS inquiries (`429` + `Retry-After`).
- **Authentication & Secrets:** `scrypt` password hashing, token-version invalidation on password change, server-side RBAC, and timing-safe HMAC verification for Razorpay payments & webhooks.
- **DPDP Act 2023 / GDPR:** Published Privacy Policy, Borrowing Terms, Acceptable Use Policy, Refund Policy, Cookie/Storage Consent Banner, self-service JSON Data Export (`GET /api/me/export`), and guarded self-service Account Deletion (`POST /api/me/delete`).
- **Observability:** Bounded 5xx in-memory ring buffer (`GET /api/admin/errors`) with optional `ERROR_WEBHOOK_URL` alerting and full backup snapshot export.

See [SECURITY.md](./SECURITY.md) for responsible disclosure details.

---

## Testing

```bash
npm test
```

Runs **18 automated tests** covering:
- Registration, `WELCOME10` coupon, wrong-password rejection, RBAC enforcement, and token invalidation on password change
- Checkout double-issue prevention, return stock restoration, and overdue fine calculation
- Loan renewals (+7 days exact, ignoring borrower's own hold, blocking `ready`/`waiting` holds, blocking unpaid fees, and `MAX_RENEWALS = 2` cap)
- Cart checkout with `WELCOME10` discount and held-copy protection
- Razorpay HMAC signature verification & tampered signature rejection
- SaaS inquiry RBAC, admin backup secret exclusion, and librarian session bootstrap
- Security headers (CSP/HSTS/nosniff) and cross-origin CSRF blocking
- DPDP data export & guarded account deletion
- Study Rooms endpoint (`GET /api/rooms`) returning seeded rooms & time slots

---

## Deployment

See [OPERATIONS.md](./OPERATIONS.md) for the complete Cloud Run deployment checklist, Razorpay webhook setup, Firestore backup CLI (`scripts/backup-firestore.mjs`), and scaling guide.

---

## Documentation

- [OPERATIONS.md](./OPERATIONS.md) — Production runbook, backups, Razorpay setup & scaling guide
- [CONTRIBUTING.md](./CONTRIBUTING.md) — How to contribute and run checks
- [SECURITY.md](./SECURITY.md) — Security controls & vulnerability reporting
- [CHANGELOG.md](./CHANGELOG.md) — Release history
- [LICENSE](./LICENSE) — MIT License
