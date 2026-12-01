# KINZO Production Deployment & Database Backup Runbook

## 1. Production Deployment (Node.js / Docker / VPS + Nginx)

### Build & Runtime
1. Set production environment variables (copy `.env.example` to `.env.local` or inject via container/systemd):
   - `NODE_ENV=production`
   - `NEXT_PUBLIC_APP_URL=https://kinzo.com.bd`
   - `DATABASE_URL` (MongoDB Atlas M10+ replica set URI) & `MONGODB_DB_NAME=kinzo`
   - `AUTH_SECRET` (minimum 32-byte cryptographically random secret)
   - `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (required in production; rate limiting fails closed with `503` if unavailable)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - Leave `SSLCOMMERZ_*` empty until post-release payment activation.
2. Run all idempotent database index scripts:
   - `npm run db:index:users-email`
   - `npm run db:index:single-owner`
   - `npm run db:index:categories`
   - `npm run db:index:delivery-zones`
   - `npm run db:index:products-inventory`
   - `node scripts/create-coupon-indexes.mjs`
   - `npm run db:index:brands`
   - `npm run db:index:orders`
   - `npm run db:index:admin-audit`
   - `npm run db:index:sessions`
   - `npm run db:index:storefront`
3. Build and start:
   ```bash
   npx tsc --noEmit
   npm run build
   npm run start
   ```

### Nginx Reverse Proxy Checklist
- Terminate TLS (HTTPS) at Nginx with valid certificate (`Strict-Transport-Security` is emitted by Next.js in production).
- Set `client_max_body_size 6m;` to match `/api/admin/uploads/images` (6 MB request cap).
- Forward client IP and protocol headers:
  ```nginx
  proxy_set_header Host $host;
  proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;
  ```
- Configure healthcheck probe on `GET /api/health` (expects HTTP `200`).

---

## 2. Database Backup & Recovery Runbook

### Primary: MongoDB Atlas Automated Backups
- Enable **Continuous Cloud Backup / Automated Snapshots** on the production Atlas cluster (M10+).
- Configure retention (e.g., 7 days hourly/daily snapshots + Point-in-Time Restore).

### Secondary / Manual: `mongodump` & `mongorestore`
- **Full backup:**
  ```bash
  mongodump --uri="$DATABASE_URL" --db="$MONGODB_DB_NAME" --archive="kinzo-backup-$(date +%F).gz" --gzip
  ```
- **Auth-only quick backup (built-in script):**
  ```bash
  node scripts/backup-auth-data.mjs
  ```

### Restore Rehearsal Procedure (Non-Production)
1. Never restore directly over the live production database.
2. Spin up a staging/temporary MongoDB database or Atlas restore target.
3. Restore the archive:
   ```bash
   mongorestore --uri="$STAGING_DATABASE_URL" --nsInclude="kinzo.*" --archive="kinzo-backup-YYYY-MM-DD.gz" --gzip --drop
   ```
4. Verify collection counts (`users`, `products`, `orders`, `order_items`, `inventory`, `admin_logs`) and run `GET /api/health` + smoke checks against staging.
