# Step 6: Final Release Without Payment + Final Overview — Questions

Before executing Step 6 (final build/typecheck, non-payment E2E verification, backup rehearsal, deployment prep, and Final Overview), please clarify the following:

---

## 1. Deployment & Hosting Target
**Q6.1 (Production hosting platform & domain):**
Which platform will host the production deployment (e.g., Vercel, VPS/Docker with Nginx, Railway, Render), and what is the production `NEXT_PUBLIC_APP_URL` domain?

**Q6.2 (Non-payment release behavior for SSLCOMMERZ UI):**
Since SSLCOMMERZ payment integration and online payment final reconciliation are deferred until after this release:
- On the storefront checkout page, should the **Online Payment (SSLCOMMERZ)** option be hidden or shown as disabled ("Coming soon"), leaving **Cash on Delivery (COD)** as the active checkout method for this release?

---

## 2. Database Backup & Recovery
**Q6.3 (Backup method & rehearsal):**
`scripts/backup-auth-data.mjs` exists in `scripts/`. For the full database backup & recovery plan/rehearsal:
- Will you use **MongoDB Atlas Automated Backups** (snapshots/PITR) or **`mongodump` / `mongorestore`**, and should we write a documented runbook + rehearsal script?

---

## 3. Release Verification & Final Overview
**Q6.4 (Smoke test environment):**
Should the Step 6 live smoke testing be performed against a local production build (`npm run build && npm run start`), a staging URL, or the live production URL after you deploy?
