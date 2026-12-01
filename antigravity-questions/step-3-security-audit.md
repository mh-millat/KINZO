# Step 3: Final Security Audit — Questions

Based on an initial inspection of `next.config.ts`, `src/lib/auth/*`, `src/app/api/admin/uploads/images/route.ts`, `.gitignore`, `.env.example`, and the project root, please clarify the following security decisions before we apply hardening changes:

---

## 1. Security Headers & CSP (`next.config.ts`)
**Q3.1 (Content-Security-Policy):**
`next.config.ts` currently sets `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control`, and `Strict-Transport-Security` (in production), but does **not** set a `Content-Security-Policy` (CSP) header.
- Should we add a strict `Content-Security-Policy` header in `next.config.ts`?
- If yes, please confirm all external origins that must be allowed (e.g. Cloudinary `res.cloudinary.com`, Google OAuth `accounts.google.com`, and later SSLCOMMERZ domains when enabled).

---

## 2. Rate Limiting & Abuse Protection
**Q3.2 (Upstash Redis fail-open vs fail-closed):**
In `src/lib/upload/cloudinary.service.ts`, if `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` are missing or Redis errors, image upload fails closed with `503`.
- For other rate-limited endpoints (login, register, refresh, checkout/orders, public search), if Redis is unavailable or unconfigured in local dev, should rate limiting fail-closed (`503`) in production and allow/bypass in `development`, or fail-closed everywhere?

**Q3.3 (Endpoints requiring rate limits):**
Which public/storefront endpoints should have explicit Upstash rate limiting added/verified in Step 3 (e.g., `/api/auth/login`, `/api/auth/register`, `/api/auth/refresh`, `/api/orders`, `/api/store/products`, `/api/cart/*`)?

---

## 3. File Upload Security
**Q3.4 (Upload folder separation & ingress limits):**
`src/app/api/admin/uploads/images/route.ts` checks `content-length <= 6 MB` and `uploadProductImage` checks `file.size <= 5 MB` + JPEG/PNG/WebP magic bytes + `kinzo/products` folder.
- If `content-length` header is omitted (chunked transfer), `request.formData()` buffers the body before `file.size` is checked. Should we configure Next.js `serverActions.bodySizeLimit` or a reverse-proxy/platform body limit rule as well?
- Should banner/brand images continue using `kinzo/products` or separate folders (e.g. `kinzo/banners`, `kinzo/brands`)?

---

## 4. Production Secrets & Git Safety
**Q3.5 (Untracked `npx` file in project root):**
There is an empty (`0` bytes) file named `npx` at the project root (`C:\backend\my-business-web\npx`). Should we delete this stray file?

**Q3.6 (`.env.example` & `.gitignore`):**
`.gitignore` ignores `.env*` (note: this also ignores `.env.example` unless `!.env.example` is added).
- Should we add `!.env.example` to `.gitignore` so `.env.example` is tracked in Git while `.env.local` and `.env` remain ignored?
- Should `.env.example` also list the deferred `SSLCOMMERZ_*` placeholder keys (with empty values) so the template is complete?
