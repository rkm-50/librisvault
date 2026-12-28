# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **LibrisVault**, please **do not** disclose it in a public GitHub issue.

Instead, report it privately via **GitHub Security Advisories** (`Security → Report a vulnerability` on this repository) with:
- A clear description of the vulnerability and potential impact
- Steps to reproduce or a proof of concept
- Suggested remediation (if known)

We aim to acknowledge reports within **48 hours** and provide a fix or mitigation plan promptly.

## Security Architecture Summary

- **Authentication & Passwords:** `scrypt` password hashing with per-user salts, token-version invalidation on password change, and Firebase Auth support.
- **Authorization:** Server-verified RBAC (`student`, `librarian`, `admin`) across every protected endpoint; never trusted solely from client UI state.
- **Web Security Headers:** `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and `X-Permitted-Cross-Domain-Policies: none`.
- **CSRF Protection:** Cross-origin state-changing `/api/*` requests with mismatched `Origin` headers are rejected with `HTTP 403` (signed Razorpay webhooks excluded).
- **Rate Limiting:** Per-IP sliding-window limits (`180/min` read, `60/min` write, `15/min` auth, `5/min` SaaS inquiry) with `trust proxy = 1`.
- **Payment Integrity:** Razorpay checkout signatures and webhooks are verified server-side with timing-safe HMAC SHA-256 checks.
- **Secrets Management:** Credentials (`ADMIN_EMAIL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `ERROR_WEBHOOK_URL`) are injected via environment variables and excluded from backups and exports.
- **Privacy (DPDP Act 2023):** Self-service JSON data export (`GET /api/me/export`) excludes secrets, and account deletion (`POST /api/me/delete`) clears credentials and private contact data while guarding against active loans/unpaid fines.
