# Changelog

All notable changes to **LibrisVault** are documented in this file.

## [1.0.0] — 2026-12-28

### Added
- **Commercial Multi-Library SaaS Architecture:** React 19 + Material UI v9 SPA backed by Express 4 + Cloud Firestore on Google Cloud Run (`asia-southeast1`), with `X-Library-Id` multi-branch scoping.
- **Verified HD Book Catalog:** 4,761 verified bundled titles + Firestore catalog (`4,789` live titles), all using HD `-L.jpg?default=false` Open Library covers with an Apple Books-style blurred ambient stage, `1×1` stub rejection, and `-M.jpg` fallback.
- **Full Circulation Suite:** Self-service Check-In/Out Kiosk, atomic checkout/return (zero double-issuing), smart holds queue, and borrow cart with `WELCOME10` (₹10) member coupon.
- **Payments:** Razorpay gateway integration (orders, HMAC SHA-256 verification, webhooks) plus Direct UPI QR + 12-digit UTR reconciliation and printable receipts.
- **Campus Features:** Study Rooms & Quiet Pods booking (`5` rooms × `5` slots), Digital Vault open-access archives, Book Requests & Wishlist with upvoting, and QR Library Cards.
- **Admin Desk:** Overview KPIs, payment verification, WhatsApp/Email/SMS reminders, Bulk CSV Import (books & members), CSV/JSON backups, audit logs, and SaaS inquiry tracking.
- **Commercial Readiness & Compliance:** CSP, HSTS, CSRF Origin guard, bounded 5xx error ring buffer (`GET /api/admin/errors`), DPDP Act 2023 self-service Data Export (`GET /api/me/export`) and Account Deletion (`POST /api/me/delete`), Acceptable Use Policy, Cookie/Storage Consent Banner, `sitemap.xml`, `robots.txt`, JSON-LD schema, and bilingual EN/HI FAQ.
- **Navigation & Responsive Polish:** URL hash routing (`#catalog`, `#rooms`, `#pricing`, etc.), sidebar `Plans & Licensing` link, mobile search bar layout, balanced `2×2` hero stats, and explicit mobile drawer close button.
- **Automated Test Suite:** 18 tests via `node --test test/*.test.js` covering auth, RBAC, circulation, renewals, cart/coupons, Razorpay HMAC, security headers/CSRF, DPDP export/deletion, and study rooms.

### Fixed
- **Loan Renewal Logic (`POST /api/loans/:id/renew`):** Added safe `dueDate` parsing, strict `status === 'issued'` validation, unpaid reading fee/fine blocking, `waiting` + `ready` hold checks (ignoring the borrower's own hold), and immediate frontend state sync + due-date toast feedback.
- **Study Rooms HTTP 500:** Exported `ROOM_SLOTS`, `INITIAL_ROOMS`, and `INITIAL_DIGITAL_RESOURCES` from `server/config.js`, auto-seeded empty collections, and added inline error/retry UI.
- **Table View Thumbnails:** Fixed `BookCover` containment with `position: 'relative'` so loaded cover images stay cleanly inside `34×46` thumbnails.
- **Cover Cleanup:** Removed 211 titles with confirmed HTTP 404 covers and eliminated `-S.jpg` thumbnail downgrades.
- **UI/UX:** Replaced native `window.confirm()` dialogs with Material UI confirmation dialogs, aligned staff (`isStaff`) permissions across views, fixed CookieBanner and Back-to-top footer overlaps, and compressed static JPEG assets by 86%.
