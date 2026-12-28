# Contributing to LibrisVault

Thank you for contributing to **LibrisVault**! Follow the guidelines below to keep changes clean, secure, and well-tested.

## Development Workflow

1. Fork the repository and create a descriptive feature or fix branch from `main`:
   ```bash
   git checkout -b feat/short-description
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Make focused changes following existing conventions:
   - **Backend (`server.js`, `server/`):** ES Modules, explicit input sanitization (`cleanString`, `isSafeUrl`), server-side RBAC checks (`requireAuth`, `requireStaff`, `requireAdmin`), and atomic Firestore transactions for inventory/loan/payment state changes.
   - **Frontend (`src/`):** React 19 + Material UI v9 (`sx` prop for layout/spacing), accessible ARIA labels, no native `alert()` / `confirm()` / `prompt()` dialogs, and mobile-first responsiveness (`390px+`).
   - **Never commit secrets:** Keep `.env`, API keys, tokens, and personal emails out of code and Git history.
4. Run all checks before opening a pull request:
   ```bash
   npm test
   npm run build
   node --check server.js
   ```
5. Open a Pull Request explaining **what changed**, **why**, and any manual verification performed (include screenshots for UI updates).

## Reporting Issues

- For bugs, use the **Bug Report** issue template and include steps to reproduce, expected behavior, and browser/device details.
- For security vulnerabilities, please follow [SECURITY.md](./SECURITY.md) instead of opening a public issue.
