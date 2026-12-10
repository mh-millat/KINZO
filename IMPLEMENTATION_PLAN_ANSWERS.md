# KINZO — 4-Step Implementation Plan & Owner Q&A

> **Important:** Please fill in your answers in **Section 2 (Questions for the Owner)** below before Step 2 implementation begins.

---

## 1. Step-by-Step Implementation Plan

### Step 1: Audit, Gap Analysis & Q&A Setup *(Completed in This Turn)*
- Inspect `src/prisma/contract.prisma`, API routes, auth/session handling, order lifecycle services, admin dashboard/sidebar, and user management pages.
- Deliver `PROJECT_AUDIT_AND_GAPS.md` and `IMPLEMENTATION_PLAN_ANSWERS.md`.
- **Zero application code changes** until owner answers are confirmed.

### Step 2: Schema, Backend Services & API Alignment
- Update `src/prisma/contract.prisma` (e.g., `Order.paymentMethod`, `Order.confirmedAt`, `Session` activity metadata, and `UserActivity` model for platform actions) and emit contract via `npm run contract:emit`.
- Implement **User Activity & Session Telemetry** tracking (`user_activities` + `sessions` IP/device/location enrichment) and update `GET /api/admin/customers/[customerId]` to return session/location/device & activity data.
- Add/refine **New / Unconfirmed Orders** (`status=PENDING`) vs. **Confirmed Orders** (`CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`) API filtering and atomic confirmation/cancellation transitions (plus `OWNER` role fix on `/api/orders`).
- Apply any SSLCOMMERZ / Guest Checkout / Email decisions confirmed in Section 2.

### Step 3: Admin Dashboard Reorganization & Frontend UI Updates
- Reorganize `src/components/admin/admin-shell.tsx` and `src/app/admin/page.tsx` into a clean, logical business order (Overview, Order Management with **New / Unconfirmed Orders** and **Confirmed Orders**, Catalog, Inventory, Users & Access, Marketing, Logistics, Analytics, System) responsive on both desktop and mobile.
- Build the dedicated **New / Unconfirmed Orders** view and **Confirmed Orders** stage-organized view.
- Update **Manage Users** (`/admin/customers`) and the **Eye button** detail page (`/admin/customers/[customerId]`) to display user email, access location/IP/device/session info, and real-time platform activity timeline (removing order-history focus from the Eye view).

### Step 4: Full Project Overview, Bug Check & End-to-End Verification
- Run `npm run contract:emit` and `npx tsc --noEmit` to guarantee zero TypeScript/contract errors.
- Run production build/dev server verification across all storefront and admin routes (`/`, `/shop`, `/categories/[slug]`, `/cart`, `/account`, `/admin`, `/admin/orders/*`, `/admin/customers`, `/admin/customers/[customerId]`).
- Verify RBAC (`OWNER`, `ADMIN`, `MEMBER`), rate limiting, stock reservation/release transactions, and deliver a complete final verification report.

---

## 2. Questions for the Owner

Please type or mark your answer beneath each question.

### Q1. Order Lifecycle — Dedicated Pages & Stages
- We will create a dedicated **New / Unconfirmed Orders** page for `PENDING` orders (today's and earlier) and a **Confirmed Orders** page for `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, and `CANCELLED` orders.
- **Question:** Once an order is confirmed on **New / Unconfirmed Orders**, should it enter `CONFIRMED` first (and then the admin advances it through `PROCESSING` -> `SHIPPED` -> `DELIVERED` on the **Confirmed Orders** page), or should confirming an order have a single-click option to jump straight to `PROCESSING` / `SHIPPED`?
- **Answer:** Confirming an order on **New / Unconfirmed Orders** (`PENDING`) should first move it to `CONFIRMED` and transfer it to the **Confirmed Orders** page. From the **Confirmed Orders** page, the admin will then advance it step-by-step through `PROCESSING` -> `SHIPPED` -> `DELIVERED` (or `CANCELLED` if needed). Do not skip directly to `PROCESSING` or `SHIPPED` on confirmation; keep the step-by-step workflow clear and separated.

### Q2. Manage Users Scope (`MEMBER` only vs. All Registered Users)
- Currently `/admin/customers` queries only `{ role: "MEMBER" }`, while `/admin/admins` (`OWNER`-only) manages `ADMIN` and `MEMBER` promotions.
- **Question:** In **Manage Users**, should the list show only customers (`MEMBER`), or all registered users (`MEMBER`, `ADMIN`, `OWNER`) with a role badge?
- **Answer:** **Manage Users** must display **all registered users** (`MEMBER`, `ADMIN`, and `OWNER`) with a clear **Role Badge** alongside their full name and email address.

### Q3. Eye Button — Location & IP Tracking Method
- Currently `sessions` stores `ipAddress` and `userAgent` on login. On local development (`127.0.0.1` / `::1`) or behind reverse proxies (Vercel/Cloudflare), IP geolocation behaves differently.
- **Question:** For showing "where the user is accessing from", should we:
  - [ ] **Option A:** Parse `x-vercel-ip-country` / `x-vercel-ip-city` / `cf-ipcountry` headers + `ipAddress` + parsed Device/Browser/OS from `userAgent` (zero external API latency, shows `"Localhost"` in local dev).
  - [x] **Option B:** Also call an IP geolocation lookup (e.g., `ipapi.co` / `ip-api.com`) for public IPs when proxy geo headers are absent.
- **Answer:** **Option B** — Parse `x-vercel-ip-country` / `x-vercel-ip-city` / `cf-ipcountry` headers + `ipAddress` + parsed Device/Browser/OS from `userAgent`, AND perform a lightweight/cached free IP geolocation lookup (`ip-api.com` or `ipapi.co` fallback) for public IPs when proxy geo headers are absent (displaying `"Localhost / Local Network"` for `127.0.0.1` / `::1` / private IPs).

### Q4. Eye Button — Which User Activities Should Be Tracked?
- **Question:** Which platform activities should appear in the user's activity feed when clicking the Eye button? (Check all you want)
  - [x] Login / Logout / Token Refresh / Password Change
  - [x] Profile & Shipping Address updates
  - [x] Cart actions (Add / Update / Remove) & Wishlist toggles
  - [x] Product / Category views & Search queries
  - [x] Order placement & Payment attempts
- **Answer:** Track **all** of the checked platform activities above in the user's activity timeline.

### Q5. Eye Button — Should Order History Be Removed Completely from `/admin/customers/[customerId]`?
- **Question:** When clicking the Eye button on a user, should `/admin/customers/[customerId]` completely omit order history/statuses and show only **Account Info, Access Location/IP/Device/Sessions, and Activity Feed** (keeping order details strictly inside `/admin/orders/*`)?
- **Answer:** **Yes.** Completely omit order history and order statuses from `/admin/customers/[customerId]` (keep order management strictly inside `/admin/orders/*`). Clicking the Eye button must show **Account Identity & Email, Access Location / IP / Device / Active & Revoked Sessions, and the User Platform Activity Feed** only.

### Q6. Checkout & Payments (`SSLCOMMERZ` & Guest Checkout)
- Currently `cart-page-client.tsx` keeps **COD** active, marks **SSLCOMMERZ** as `"Coming Soon"`, and requires sign-in before checkout.
- **Question:** For this business readiness pass, should we:
  1. Enable **SSLCOMMERZ** at checkout now (using `.env.local` sandbox/live credentials), or keep it as `"Coming Soon"` until you configure live store credentials?
  2. Keep **Member-only checkout** (sign in required at `/cart`) or enable **Guest Checkout**?
- **Answer:**
  1. **SSLCOMMERZ:** Enable SSLCOMMERZ in the checkout UI and wire the full payment flow now so it works seamlessly with `.env.local` sandbox/live credentials alongside Cash on Delivery (`COD`).
  2. **Guest Checkout:** Enable **Guest Checkout** (allowing unauthenticated customers to place orders without mandatory login, while linking orders and activity logs automatically when a registered user is signed in).

### Q7. Admin Dashboard Sidebar Order Preference
- **Question:** Does this reorganized sidebar order work for your daily workflow?
  1. **Overview:** Dashboard
  2. **Order Management:** New / Unconfirmed Orders, Confirmed Orders (with Processing / Shipped / Delivered / Cancelled sections)
  3. **Catalog:** Products, Categories, Brands
  4. **Inventory:** Stock Overview, Low Stock Alerts
  5. **Users & Access:** Manage Users (with Eye activity/location view), Admin Management *(Owner only)*
  6. **Marketing & Storefront:** Coupons & Offers, Homepage & Banners
  7. **Logistics & Analytics:** Delivery Settings, Sales Reports
  8. **System & Account:** Security Audit Logs *(Owner only)*, Profile
- **Answer:** **Yes**, this exact sidebar organization works well. Ensure all navigation groups and actions remain cleanly accessible and responsive on both desktop and mobile layouts.