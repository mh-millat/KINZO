# Step 4: Concurrency, Database & 200k-User Scale/Performance — Questions

Based on inspecting `src/lib/database/mongodb.ts` and `scripts/`, please answer these questions before we design/apply Step 4 optimizations:

---

## 1. Target Workload & Hosting Architecture
**Q4.1 (Deployment target & runtime):**
Where will KINZO be deployed in production?
- **(A)** Serverless (e.g., Vercel Functions), OR
- **(B)** Long-running Node.js server / container (e.g., VPS, Railway, Render, EC2 with `next start`)?
*(This directly affects `MongoClient` caching in `src/lib/database/mongodb.ts`—currently `globalForMongo.kinzoMongoClient` is only cached when `NODE_ENV !== "production"`—and `maxPoolSize: 20` tuning.)*

**Q4.2 (MongoDB Atlas tier & replica set):**
What MongoDB Atlas tier (e.g., M0/M2/M10/M30+) will be used for the ~200,000 target users, and is it a replica set (required for `runMongoTransaction` with `readConcern: "snapshot"` and `writeConcern: { w: "majority" }`)?

---

## 2. Database Indexes & Query Optimization
**Q4.3 (Missing index scripts):**
`scripts/` currently has index scripts for `users`, `categories`, `delivery-zones`, `products`/`inventory`, `carts`, and `coupons`, but **no** index scripts for:
- `brands` (`slug` unique, `isActive`)
- `orders` (`placedAt`, `userId`, `orderNumber` unique, `status`, `paymentStatus`)
- `order_items` (`orderId`, `productId`)
- `admin_logs` (`createdAt`, `action`, `adminId`)
- `sessions` (`userId`, `revokedAt`, `expiresAt` TTL)
- `store_banners` (`isActive`, `sortOrder`)
- `wishlist` (`userId`, `productId`)

Should we create idempotent index creation scripts in `scripts/` (and `package.json` `db:index:*` entries) for all of these collections?

**Q4.4 (Caching strategy for high-traffic storefront reads):**
For ~200k users hitting the storefront (`/` homepage banners, `/api/brands`, `/api/categories`, `/api/store/products`, `/api/delivery-areas`):
- Should we add short-TTL Upstash Redis caching or Next.js ISR/cache tags (`revalidateTag`) for public catalog/banner reads, or keep them live MongoDB queries with indexes first?

---

## 3. Load Testing & Monitoring
**Q4.5 (Load testing tool & target RPS):**
Which load testing tool do you prefer for Step 4 verification (e.g., `k6`, `autocannon`, or `artillery`), and what peak concurrent users / requests-per-second target should we test against locally or in staging?

**Q4.6 (Monitoring & alerting):**
Do you have a preferred monitoring/logging stack (e.g., Sentry, Axiom/Datadog, Vercel Analytics, or structured JSON logs + healthcheck endpoint) for production error tracking and slow-query alerting?
