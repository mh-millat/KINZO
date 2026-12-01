# KINZO Scale, Concurrency & Observability Guide (~200k Target Users)

## 1. MongoDB Pooling & Transactions
- **Client & Pool (`src/lib/database/mongodb.ts`):**
  - Uses a single `globalThis.kinzoMongoClient` instance and deduplicated `kinzoMongoConnectPromise` across cold starts.
  - Pool tuned for a long-running Node.js server (`next start` / container): `maxPoolSize: 50`, `minPoolSize: 5`, `maxConnecting: 5`, `maxIdleTimeMS: 60000`, `socketTimeoutMS: 45000`.
- **Transactions (`runMongoTransaction`):**
  - Uses `readConcern: "snapshot"`, `writeConcern: { w: "majority" }`, `readPreference: "primary"`, and always closes sessions in `finally`.
  - Requires a MongoDB replica set (Atlas M10/M20/M30+ recommended for 200k users).

## 2. Database Indexes (`scripts/create-*.mjs`)
All collection indexes are idempotent and can be run safely via:
- `npm run db:index:users-email`
- `npm run db:index:single-owner`
- `npm run db:index:categories`
- `npm run db:index:delivery-zones`
- `npm run db:index:products-inventory`
- `npm run db:index:coupons` (`node scripts/create-coupon-indexes.mjs`)
- `npm run db:index:brands` (`slug` unique, `isActive + name`)
- `npm run db:index:orders` (`orderNumber` unique, `userId + placedAt`, `placedAt + status + paymentStatus`, `order_items.orderId`, `order_items.productId`)
- `npm run db:index:admin-audit` (`createdAt`, `action + createdAt`, `resourceType + createdAt`, `adminId + createdAt`)
- `npm run db:index:sessions` (`refreshTokenHash` unique, `userId + revokedAt`, `expiresAt` TTL auto-cleanup)
- `npm run db:index:storefront` (`store_banners` active+sort, `wishlists.userId` unique, `wishlist_items` unique pair)

## 3. Public Storefront Caching
- `src/lib/cache/storefront-cache.service.ts` provides a 60s Upstash Redis cache with automatic fallback to live MongoDB queries when Redis is unconfigured.
- Public catalog endpoints (`/api/brands`, `/api/categories`, `/api/store/products`, `/api/delivery-areas`) emit `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`.
- Admin mutations invalidate relevant cache keys immediately.

## 4. Healthcheck, Logging & Alerting Checklist
- **Healthcheck:** `GET /api/health` pings MongoDB (`{ ping: 1 }`) with `no-store` and returns `200` or `503`.
- **Structured Logging (`src/lib/observability/logger.ts`):** Emits JSON logs (`ts`, `level`, `service`, `event`) and `measureSlowOperation` warnings (`>= 500ms`).
- **Recommended Production Alerts:**
  - `/api/health` non-200 for 2 consecutive checks (30s interval)
  - API `5xx` error rate `> 1%` over 5 minutes
  - `p95` API latency `> 600ms` or MongoDB Atlas CPU/connections `> 80%`
  - Upstash Redis error rate `> 0` (triggers fail-closed `503` on rate-limited endpoints in production)

## 5. Load Testing (`k6`)
Run against local or staging:
```bash
k6 run -e BASE_URL=http://localhost:3000 scripts/load-test-k6.js
```
