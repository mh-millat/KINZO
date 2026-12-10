# KINZO E-Commerce Platform — Project Audit & Gap Analysis

> **Audit Scope:** Next.js App Router, TypeScript, Prisma 8 (`src/prisma/contract.prisma`), MongoDB (`getCollection` / `runMongoTransaction`), Upstash Redis rate limiting, Cloudinary/ImgBB uploads, Auth/RBAC (`OWNER`, `ADMIN`, `MEMBER`), Checkout/Payments (COD & SSLCOMMERZ), Order Lifecycle, Admin Dashboard, and User Activity Monitoring.  
> **Note on `README.md`:** The repository `README.md` currently contains the default `create-next-app` boilerplate plus `# K I N Z O`. All business readiness requirements below are evaluated against the actual codebase implementation and your updated business rules.

---

## 1. Executive Summary & Business Readiness Assessment

**Overall Readiness:** **~75% Production-Ready (Strong Core Security & Catalog Foundation; Key Operational Gaps in Order Workflow, Payment Activation, and User Session/Activity Visibility)**

### Strengths Observed
- **Security & Auth Architecture:** JWT access/refresh tokens (`kinzo_access`) with `tokenVersion` revocation, `sessions` collection (`ipAddress`, `userAgent`, `expiresAt`, `revokedAt`), `hasAdminAccess` / `hasOwnerRole` RBAC guards, and Upstash Redis rate limiting (`@upstash/ratelimit`) on auth, orders, and uploads.
- **Transactional Integrity:** `createOrder()` and `updateAdminOrder()` use `runMongoTransaction` to atomically reserve/release inventory (`availableQty` / `reservedQty`), record `stock_movements`, and manage `coupon_usages`.
- **Catalog & Storefront:** Full product/variant/category/brand management, Flash Sale toggles, Cloudinary/ImgBB image verification, delivery zones/areas/charges, and responsive dark/light glass UI.

### Critical Gaps Blocking Full Business Launch
1. **Admin Order Lifecycle & Split Views:** `/admin/orders` is a single unified list with a status dropdown. There are no dedicated **New / Unconfirmed Orders** (`PENDING`) vs. **Confirmed Orders** (`CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`) pages/views, and `admin-order-status.service.ts` restricts manual confirmation/cancellation to `COD` + `PENDING` only.
2. **Manage Users & Eye-Button Behavior:** `/admin/customers` (`getAdminCustomers`) only lists `MEMBER` users, and clicking the **Eye button** (`/admin/customers/[customerId]`) currently shows **Orders, Total Spent, Addresses, and Reviews** instead of **access location / IP / device / active sessions** and **platform activity/actions**.
3. **SSLCOMMERZ Payment UI Disabled & Guest Checkout Blocked:** While SSLCOMMERZ backend routes (`/api/payments/sslcommerz/*`) exist and `order-validation.schema.ts` accepts `COD | BKASH | NAGAD | ROCKET`, `cart-page-client.tsx` currently disables online payment (`Coming Soon`) and blocks unauthenticated guest checkout.
4. **Admin Sidebar Organization:** `src/components/admin/admin-shell.tsx` groups `Orders`, `Inventory`, `Low Stock`, and `Customers` under a single `Operations` group without dedicated `New Orders` / `Confirmed Orders` entry points or an explicit `Users` section.
5. **Owner Role Gap on `/api/orders`:** `src/app/api/orders/route.ts` checks `["MEMBER", "ADMIN"].includes(user.role)` and omits `"OWNER"`.
6. **Prisma Schema Drift:** `Order` in `src/prisma/contract.prisma` is missing `paymentMethod`, whereas `order.service.ts` writes `paymentMethod` to MongoDB `orders`.

---

## 2. Module-by-Module Audit Table

| Module | Status | Key Files | Bugs & Gaps |
| :--- | :--- | :--- | :--- |
| **Auth, Sessions & RBAC** | **Working (Needs Activity Hook)** | `src/lib/auth/auth-guard.service.ts`, `src/lib/auth/auth-refresh.service.ts`, `src/prisma/contract.prisma` (`User`, `Session`) | `Session` stores `ipAddress` & `userAgent`, but there is no geo-location lookup/enrichment, no `lastActiveAt` update on requests, and no `user_activities` log collection for member browsing/cart/checkout actions. |
| **Admin Dashboard & Navigation** | **Needs Reorganization** | `src/components/admin/admin-shell.tsx`, `src/app/admin/page.tsx` | Sidebar sections (`Catalog`, `Operations`, `Marketing`, `Logistics`, `Analytics`) lack dedicated **New / Unconfirmed Orders** vs. **Confirmed Orders** links; `Manage Customers` is grouped under `Operations` instead of a clear Users/Access section; `Pending Orders` card links to generic `/admin/orders`. |
| **Orders & Lifecycle** | **Partial / Gap** | `src/lib/order/order.service.ts`, `src/lib/order/admin-order-status.service.ts`, `src/app/admin/orders/page.tsx`, `src/app/admin/orders/[orderId]/page.tsx`, `src/app/api/orders/route.ts` | 1) No separate **New / Unconfirmed Orders** page vs. **Confirmed Orders** page.<br>2) `api/orders/route.ts` excludes `OWNER` role.<br>3) `contract.prisma` `Order` lacks `paymentMethod` field.<br>4) Manual confirmation in `admin-order-status.service.ts` only permits `COD` + `PENDING`.<br>5) Customer `/account` page lacks a self-service cancel option if desired. |
| **Checkout & Payments (COD + SSLCOMMERZ)** | **Partial** | `src/components/store/cart/cart-page-client.tsx`, `src/lib/payments/sslcommerz-*.service.ts`, `src/app/api/payments/sslcommerz/*` | SSLCOMMERZ backend routes exist, but `cart-page-client.tsx` hardcodes it as disabled (`Coming Soon`). Guest checkout is blocked in UI and `POST /api/orders` (`userId` required on `Order`, `Payment`, `CouponUsage`). |
| **Manage Users & Eye Button** | **Gap vs. Requirement** | `src/app/admin/customers/page.tsx`, `src/app/admin/customers/[customerId]/page.tsx`, `src/lib/customer/admin-customer.service.ts`, `src/app/api/admin/customers/*` | Clicking the Eye button opens `/admin/customers/[customerId]`, which focuses on **order history & total spent** and does **not** query `sessions` or show IP/location, device/browser, or user platform activity. Also `getAdminCustomers` filters `role: "MEMBER"` only. |
| **Products, Categories & Flash Sale** | **Working** | `src/app/admin/products/*`, `src/app/admin/categories/page.tsx`, `src/lib/product/product.service.ts`, `src/lib/category/category.service.ts` | Full CRUD, variants, Flash Sale selection & inline pricing, `showInCollection` / `showOnHome` toggles, and Cloudinary/ImgBB uploads with Upstash rate limiting. |
| **Inventory & Stock Transactions** | **Working** | `src/app/admin/inventory/*`, `src/lib/order/order.service.ts`, `src/lib/order/admin-order-status.service.ts` | Atomic stock reservation (`availableQty` -> `reservedQty`) on order placement and release (`RELEASE`) on cancellation inside MongoDB transactions. |
| **Coupons & Delivery Zones** | **Working** | `src/app/admin/coupons/*`, `src/app/admin/delivery/page.tsx`, `src/lib/shipping/delivery-settings.service.ts` | Scope-based coupons (`GLOBAL`, `CATEGORY`, `PRODUCT`), per-user limits, and zone/area delivery charges work properly. |
| **Security & Audit Logs** | **Working (Owner-Only)** | `src/app/admin/security/page.tsx`, `src/app/api/admin/security/audit/route.ts`, `src/lib/admin/admin-audit.service.ts` | Tracks admin actions (`admin_logs`) for `OWNER` role; does not track regular customer (`MEMBER`) activity. |
| **Storefront & Account UI** | **Working** | `src/app/(store)/*`, `src/components/store/*` | Responsive dark/light glass theme (`#0D0F14` / `#151922`), `max-w-[1680px]` layout, `Buy Now` -> `/cart` flow, wishlist, and `/account` order history. |

---

## 3. Detailed Gap Analysis

### 3.1 Admin Dashboard Reorganization (`src/components/admin/admin-shell.tsx` & `src/app/admin/page.tsx`)
- **Current State:** Navigation is ordered as `Overview -> Catalog -> Operations (Orders, Inventory, Low Stock, Customers) -> Marketing -> Logistics -> Analytics -> Account & System`.
- **Gap:** As order volume grows, admins need immediate separation between **unconfirmed incoming orders** requiring action and **confirmed/in-fulfillment orders**, plus a dedicated **Manage Users** entry point with clear access/activity visibility.

### 3.2 Order Lifecycle: New / Unconfirmed vs. Confirmed Orders
- **Current State:**
  - `createOrder()` sets `status: "PENDING"`.
  - `/admin/orders` fetches all orders into one table regardless of confirmation state.
  - `admin-order-status.service.ts` transitions: `PENDING -> [CONFIRMED, CANCELLED]`, `CONFIRMED -> [PROCESSING]`, `PROCESSING -> [SHIPPED]`, `SHIPPED -> [DELIVERED]`.
- **Gap:**
  - Need a dedicated **New / Unconfirmed Orders** page (e.g. `/admin/orders/new` or `/admin/orders/unconfirmed`) showing all `status: "PENDING"` orders (today's and earlier) with quick **Confirm Order** and **Cancel Order** actions.
  - Need a dedicated **Confirmed Orders** page (e.g. `/admin/orders/confirmed` or organized `/admin/orders`) showing orders after confirmation, organized cleanly by stage (`CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`).
  - `Order` in `contract.prisma` should declare `paymentMethod String` and `confirmedAt DateTime?` so schema and database documents match.

### 3.3 Manage Users & Eye-Button Location / Activity Tracking
- **Current State:**
  - `/admin/customers` displays `Name`, `Contact` (email + phone), `Status`, `Verification`, `Joined`, `Last Login`, and an **Eye** link to `/admin/customers/[customerId]`.
  - `/admin/customers/[customerId]` displays `Total Orders`, `Total Spent`, `Recent Orders`, `Saved Addresses`, and `Recent Reviews`.
- **Gap:**
  - Clicking the **Eye button** must **not** primarily show order history/order statuses.
  - Instead, it must show:
    1. **Access & Session Telemetry:** IP address, parsed/inferred location (city/country from proxy headers or IP lookup if enabled), device/OS/browser parsed from `userAgent`, active vs. revoked sessions from `sessions`, and `lastLoginAt` / `lastActiveAt`.
    2. **Platform Activity Timeline:** What actions the user is performing on the platform (e.g., Login, Logout, Cart Add/Update, Wishlist Toggle, Checkout Attempt, Profile/Address Update, Password Change) stored in a lightweight `user_activities` collection (or `UserActivity` model in `contract.prisma`).

### 3.4 Remaining Business Readiness Items
- **SSLCOMMERZ Activation:** Decide whether to enable SSLCOMMERZ in `cart-page-client.tsx` now or keep COD-only until merchant credentials are live.
- **Guest Checkout:** Decide whether checkout remains member-only (`/login?next=%2Fcart`) or supports guest checkout.
- **Role Access:** Fix `src/app/api/orders/route.ts` so `OWNER` can also test/use `/api/orders`.
