# KINZO Repository Guide and Figma Blueprint

> Repository inspection snapshot: 2026-12-16. This document records code that exists in this checkout. It is not a production-readiness certification: external credentials, deployed database contents, remote payment behavior, and live UX have not been independently verified. “Planned” design notes are recommendations, not claims about implemented behavior.

## 1. Project Overview & Tech Stack

KINZO is a Bangladesh-focused storefront and commerce/admin application. The current architecture uses Next.js App Router 16.4.6, React 19.3, TypeScript, Tailwind CSS 4, MongoDB with the MongoDB driver and Prisma 8 contract tooling, Zod validation, JOSE/Bcrypt authentication, Upstash Redis rate limiting, Cloudinary image services, and an SSLCOMMERZ payment integration. `src/app` contains route segments and handlers; `src/lib` contains domain services; `src/components` contains storefront/admin UI; `KinzoBot` contains the assistant UI and logic; `src/prisma/contract.prisma` describes MongoDB collections.

The global palette is light-only (`color-scheme: light`) with indigo primary `#4F46E5`, orange secondary `#EA580C`, slate surfaces, and Poppins font variables. Some navigation/footer surfaces use dark indigo brand backgrounds; there is no user-selectable dark theme in `src/app/globals.css`.

Guest checkout is implemented in the cart client and order route/service. Cash on Delivery is supported. The cart UI exposes COD and SSLCOMMERZ choices; payment/session endpoints exist. The code alone does not prove that merchant credentials or the external gateway are configured in a target environment.

Repository map:

- `src/app/(store)/`: public storefront routes and shared layout.
- `src/app/admin/`: admin and owner pages/layout.
- `src/app/api/`: App Router API handlers.
- `src/components/store/`, `src/components/admin/`, `src/components/shared/`, `src/components/providers/`: UI and state.
- `src/lib/`: authentication, catalog, cart, coupon, order, shipping, payment, admin, database and other services.
- `KinzoBot/`: shopping assistant widget, API orchestration, FAQ, intent and guardrail modules.
- `src/prisma/contract.prisma`, `contract.json`, `contract.d.ts`: Prisma 8 schema contract and generated artifacts; `db.ts` is the database client module.
- `scripts/`, `migrations/`, `public/`: database/index scripts and migrations, public assets.

## 2. Complete Inventory of Pages, Panels & Modules (From Actual Code)

### Storefront Pages

The `(store)` route group does not appear in public URLs.

| Route | File | Current role |
|---|---|---|
| `/` | `src/app/(store)/page.tsx` | Server-rendered storefront home; homepage catalog sections and configured content are loaded here. |
| `/shop` | `src/app/(store)/shop/page.tsx` | Shop/browse listing. |
| `/products` | `src/app/(store)/products/page.tsx` | Product listing route. |
| `/products/[slug]` | `src/app/(store)/products/[slug]/page.tsx` | Product details route; client detail UI is `src/components/store/product/product-details-client.tsx`. |
| `/categories` | `src/app/(store)/categories/page.tsx` | Category index. |
| `/categories/[slug]` | `src/app/(store)/categories/[slug]/page.tsx` | Category-specific catalog. |
| `/brands` | `src/app/(store)/brands/page.tsx` | Brand index. |
| `/brands/[slug]` | `src/app/(store)/brands/[slug]/page.tsx` | Brand-specific listing. |
| `/search` | `src/app/(store)/search/page.tsx` | Search results route. |
| `/cart` | `src/app/(store)/cart/page.tsx` | Cart and checkout page; primary client flow is `src/components/store/cart/cart-page-client.tsx`. |
| `/login`, `/register` | `src/app/(store)/login/page.tsx`, `register/page.tsx` | Sign-in and account registration. Google auth callback continuation is `/auth/continue` at `src/app/auth/continue/page.tsx`. |
| `/account` | `src/app/(store)/account/page.tsx` | Signed-in account/order history. |
| `/profile` | `src/app/(store)/profile/page.tsx` | Signed-in profile management. |
| `/wishlist` | `src/app/(store)/wishlist/page.tsx` | Wishlist display and removal/clear controls. |
| `/payment/success`, `/payment/failed`, `/payment/cancelled` | `src/app/(store)/payment/{success,failed,cancelled}/page.tsx` | Payment result screens. |

No distinct public order-tracking-by-number page was found in `src/app`; `/account` displays signed-in orders. Tracking shipment fields/API behavior should not be interpreted as a public tracking screen.

### Shared Storefront Shell, Navigation & Components

- `src/app/(store)/layout.tsx`: resolves current user, seeds cart/wishlist provider state, and mounts activity tracking, header, footer and deferred KinzoBot.
- `src/components/store/header/store-header.tsx`: fetches active categories and composes desktop header, mobile header and mobile bottom navigation.
- `src/components/store/header/desktop-header.tsx`: desktop navigation/search/account/cart presentation.
- `src/components/store/header/mobile-header.tsx`: mobile header/navigation controls.
- `src/components/store/header/mobile-bottom-nav.tsx`: mobile bottom navigation, including category/navigation shortcuts.
- `src/components/store/header/cart-count-badge.tsx`: cart count UI.
- `src/components/store/footer/store-footer.tsx`: storefront footer.
- `src/components/providers/storefront-state-provider.tsx`: shared authentication/cart/wishlist state.
- `src/components/providers/auth-session-provider.tsx`: auth session provider.
- `src/components/store/cart/cart-page-client.tsx`: guest and signed-in cart, shipping quote, coupon preview/application, and checkout submission UI.
- `src/components/store/product/product-details-client.tsx`: product selection, buying actions and product offer UI.
- `src/components/store/product/compact-product-card.tsx`, `compact-product-card-actions.tsx`: product listing cards and actions.
- `src/components/store/category-thumbnail.tsx`, `storefront-image.tsx`: category and image rendering.
- `src/components/store/home/homepage-section-heading.tsx`, `store-faq-accordion.tsx`, `src/components/shared/arrival-cards.tsx`, `motion-primitives.tsx`, `kinzo-logo.tsx`: reusable home, motion and branding components.
- `src/components/store/activity-tracker.tsx`: storefront activity reporting client.
- `src/components/store/deferred-kinzobot-widget.tsx`: lazy chatbot launcher and greeting prompt, mounted by the store layout.
- `KinzoBot/widget.tsx`: opened chatbot panel, chat interaction, product/coupon cards and assistant-assisted purchase form.

There is also `src/components/store/layout.tsx`, a separate component with shell-like behavior. The route-group layout actually found at `src/app/(store)/layout.tsx` is the route entry point and the one that mounts `DeferredKinzoBotWidget`.

### Admin / Owner Pages and Panels

`src/app/admin/layout.tsx` wraps the admin route tree with access checks and `src/components/admin/admin-shell.tsx`. The shell groups links into Overview, Order Management, Catalog, Inventory, Users & Access, Marketing & Storefront, and Logistics & Analytics. Admin-only versus owner-only visibility is defined in the shell; Admin Management is owner-only. These pages are separate route screens (some routes delegate their content to reusable components):

| Route | File | Current role |
|---|---|---|
| `/admin` | `src/app/admin/page.tsx` | Dashboard metrics/recent order overview. |
| `/admin/products`, `/admin/products/new`, `/admin/products/[productId]/edit` | `src/app/admin/products/page.tsx`, `new/page.tsx`, `[productId]/edit/page.tsx` | Product list, create and edit; variants/pricing and catalog attributes. |
| `/admin/categories` | `src/app/admin/categories/page.tsx` | Category management. |
| `/admin/brands` | `src/app/admin/brands/page.tsx` | Brand management. |
| `/admin/orders`, `/admin/orders/unconfirmed`, `/admin/orders/confirmed`, `/admin/orders/[orderId]` | `src/app/admin/orders/page.tsx`, `unconfirmed/page.tsx`, `confirmed/page.tsx`, `[orderId]/page.tsx` | All, unconfirmed and confirmed order views plus order detail/actions. |
| `/admin/inventory`, `/admin/inventory/low-stock` | `src/app/admin/inventory/page.tsx`, `low-stock/page.tsx` | Stock overview, adjustment/history and low-stock list. |
| `/admin/customers`, `/admin/customers/[customerId]` | `src/app/admin/customers/page.tsx`, `[customerId]/page.tsx` | Customer list and customer detail. |
| `/admin/admins` | `src/app/admin/admins/page.tsx` | Admin account management. The route has its own layout at `src/app/admin/admins/layout.tsx`. |
| `/admin/coupons`, `/admin/coupons/new`, `/admin/coupons/[couponId]`, `/admin/coupons/[couponId]/edit` | `src/app/admin/coupons/...` | Coupon list, creation, detail and edit; shared form is `src/components/admin/coupons/coupon-form.tsx`. |
| `/admin/homepage` | `src/app/admin/homepage/page.tsx` | Homepage banner/content and top-selling configuration. |
| `/admin/delivery` | `src/app/admin/delivery/page.tsx` | Delivery settings management. |
| `/admin/reports` | `src/app/admin/reports/page.tsx` | Sales report view/export. |
| `/admin/profile` | `src/app/admin/profile/page.tsx` | Admin profile/session actions. |
| `/admin/security` | `src/app/admin/security/page.tsx` | Security/audit UI, with route-specific layout `src/app/admin/security/layout.tsx`. |

`src/components/admin/admin-orders-board.tsx` provides order board UI. `src/app/admin/loading.tsx`, `src/app/(store)/loading.tsx`, and `src/app/loading.tsx` provide route loading states.

### Backend APIs

Methods below are exported by the corresponding `route.ts` files. Dynamic segments use square-bracket names as in the filesystem. This is an endpoint inventory, not an exhaustive description of each response schema.

**Public/storefront and customer APIs**

| Methods | Route | Purpose indicated by route/module |
|---|---|---|
| GET, PATCH | `/api/account/profile` | Read/update signed-in profile. |
| POST | `/api/activity` | Record storefront activity. |
| GET | `/api/brands` | Public brand data. |
| GET, POST, DELETE | `/api/cart` | Read, add/update through cart service, clear cart. |
| PATCH | `/api/cart/items` | Update cart item quantity. |
| DELETE | `/api/cart/items/[cartItemId]` | Remove cart item. |
| POST | `/api/cart/coupon` | Validate/apply one or more coupon codes; guest request can include item identities/quantities. |
| GET | `/api/categories` | Public category data. |
| GET | `/api/coupons/active` | Active, in-date, under-limit coupons and eligible scope identifiers/names. |
| GET | `/api/delivery-areas` | Public delivery areas. |
| GET | `/api/products/[productId]/variants` | Product variant data. |
| GET | `/api/shipping/quote` | Quote delivery from district. |
| GET | `/api/store/products` | Storefront product listing/search data. |
| GET, POST, DELETE | `/api/wishlist` | Read/add/clear wishlist. |
| DELETE | `/api/wishlist/items/[productId]` | Remove wishlist product. |
| GET, POST | `/api/orders` | List signed-in orders and create guest or signed-in orders (POST). |
| POST | `/api/activity` | Activity capture. |
| GET | `/api/kinzobot` | Assistant request endpoint; export declaration is in `src/app/api/kinzobot/route.ts`. |
| GET | `/api/health` | Health status. |

**Authentication APIs**

| Methods | Route |
|---|---|
| GET | `/api/auth/google`, `/api/auth/google/callback` |
| POST | `/api/auth/login`, `/api/auth/logout`, `/api/auth/logout-all`, `/api/auth/refresh`, `/api/auth/register` |

**Payment APIs**

| Methods | Route |
|---|---|
| POST | `/api/payments/sslcommerz/session`, `/api/payments/sslcommerz/success`, `/api/payments/sslcommerz/fail`, `/api/payments/sslcommerz/cancel`, `/api/payments/sslcommerz/ipn`, `/api/payments/success` |

**Admin APIs**

| Methods | Route |
|---|---|
| GET | `/api/admin/admins`, `/api/admin/admins/members` |
| PATCH | `/api/admin/admins/[userId]/role` |
| GET, POST | `/api/admin/brands`, `/api/admin/categories`, `/api/admin/coupons`, `/api/admin/delivery-areas`, `/api/admin/delivery-zones`, `/api/admin/homepage/banners`, `/api/admin/products` |
| PATCH, DELETE | `/api/admin/brands/[brandId]`, `/api/admin/categories/[categoryId]`, `/api/admin/homepage/banners/[bannerId]` |
| GET | `/api/admin/coupons/products`, `/api/admin/coupons/[couponId]/usage`, `/api/admin/customers`, `/api/admin/customers/[customerId]`, `/api/admin/inventory`, `/api/admin/inventory/low-stock`, `/api/admin/inventory/summary`, `/api/admin/inventory/[productId]/movements`, `/api/admin/orders`, `/api/admin/sales-reports`, `/api/admin/sales-reports/export`, `/api/admin/security/audit` |
| GET, PATCH, DELETE | `/api/admin/coupons/[couponId]`, `/api/admin/products/[productId]` |
| PATCH | `/api/admin/customers/[customerId]/status`, `/api/admin/delivery-areas/[deliveryAreaId]`, `/api/admin/delivery-settings`, `/api/admin/inventory/[productId]`, `/api/admin/orders/[orderId]`, `/api/admin/products/flash-sale`, `/api/admin/products/[productId]/variants/[variantId]`, `/api/admin/[deliveryZoneId]` |
| GET, PATCH | `/api/admin/delivery-settings`, `/api/admin/inventory/[productId]`, `/api/admin/orders/[orderId]`, `/api/admin/products/[productId]` |
| GET, PUT | `/api/admin/homepage/top-selling` |
| POST | `/api/admin/products/[productId]/variants` |
| PATCH, DELETE | `/api/admin/products/[productId]/variants/[variantId]` |
| POST, DELETE | `/api/admin/uploads/images` |

The admin route set includes separate delivery settings, delivery areas and delivery zones handlers. `/api/admin/[deliveryZoneId]` is a top-level dynamic handler; do not silently treat it as an alias for `/api/admin/delivery-zones/[id]`.

### Data Models & Enums (`src/prisma/contract.prisma`)

The schema declares MongoDB-backed models and string-typed status/type fields; no Prisma `enum` declarations were found. Models and their observed main fields are:

| Model | Main stored data |
|---|---|
| `User` | Email/password, first/last name, phone, role/status, token version, verification, avatar, login and timestamps. |
| `Address` | User, recipient/contact, street/area/city/district/postal/country, address type/default and timestamps. |
| `Session` | User/token version, hashed refresh token, expiry/revocation, IP/location, user-agent/device/browser/OS, activity and timestamps. |
| `UserActivity` | User, action/category/description, path, IP/location/device, metadata and timestamp. |
| `Category` | Name/slug/description, image/banner refs, parent, active/collection/home flags, sort order and timestamps. |
| `Brand` | Name/slug/logo/description/active and timestamps. |
| `Product` | Name/search/slug/descriptions, category/brand, base/compare prices, currency/status/order lock, merchandising flags, SEO and timestamps. |
| `ProductVariant` | Product, SKU/name/attributes, price/compare price, active and timestamps. |
| `ProductImage` | Product/variant, URL/public ID/uploader/alt/order/primary and timestamps. |
| `Inventory` | Product/variant, available/reserved/low-stock quantities and update time. |
| `StockMovement` | Product/variant, movement type/quantity/reference/note/actor/time. |
| `Cart` | User, expiry and timestamps. |
| `CartItem` | Cart/product/variant, quantity, stored unit price and product/image snapshots. |
| `Wishlist` | User and timestamps. |
| `WishlistItem` | Wishlist/product and creation time. |
| `Order` | Number, nullable user/guest contacts, status/payment status/method, subtotal/discount/shipping/tax/total, currency, coupon code(s)/breakdown, address snapshots, notes, lifecycle dates. |
| `OrderItem` | Order/product/variant snapshots, quantity, unit price, discount/coupon breakdown, line total. |
| `Payment` | Order/user, provider/method, transaction/reference, amount/currency/status, paid/failure data and timestamps. |
| `Refund` | Order/payment, amount/reason/status/provider refund ID/processed time and timestamps. |
| `Coupon` | Code/description, scope/category/product IDs, discount type/value, min spend/max cap, usage/per-user limits, date range, active flag and timestamps. |
| `CouponUsage` | Coupon, nullable user, order and creation time. |
| `Banner` | Title/subtitle, desktop/mobile image, target, position/active/order/date range and timestamps. |
| `HomepageSection` | Key/title/subtitle/type, enabled/order, product IDs/config/date range and timestamps. |
| `Review` | User/product/optional order, rating/title/comment, verified-purchase/status and timestamps. |
| `Notification` | User/title/message/type/target/read state and timestamps. |
| `Shipment` | Order/courier/tracking/status/shipping charge/shipped/delivered times and timestamps. |
| `AdminLog` | Admin/action/resource/description/IP/user-agent/metadata and timestamp. |
| `DeliveryZone` | Zone name/district/optional area/charge/active and timestamps. |
| `DeliveryArea` | District/area/active and timestamps. |

Notable stored string values used in code include user roles `OWNER`, `ADMIN`, `MEMBER`; coupon scopes `GLOBAL`, `CATEGORY`, `PRODUCT`; coupon discount types `PERCENTAGE`, `FIXED`; payment methods accepted by the order schema `COD`, `SSLCOMMERZ`, `BKASH`, `NAGAD`, `ROCKET`; and order/payment status strings. These are not Prisma enums in the contract.

## 3. What Is Done ("Ki Hoise") vs. What Is Not Done ("Ki Hoy Nai / Pending")

Status here means present in this source checkout. It does not certify deployment, third-party credentials, or production data.

### Implemented & Working in Code

- [x] Storefront route group, shared navigation/footer, product/category/brand/search pages, cart and account/profile/wishlist pages exist.
- [x] Light palette is fixed in `src/app/globals.css`; responsive desktop/mobile navigation components exist.
- [x] Guest cart state and checkout form are implemented in `cart-page-client.tsx`; authenticated cart state is also supported. Guest checkout sends product/variant IDs and quantities, not authoritative prices.
- [x] Order service reloads catalog/variant prices, computes totals and shipping charge, reserves inventory transactionally, stores order and order-item snapshots, and supports guest orders.
- [x] COD is an order-schema option and cart UI option. SSLCOMMERZ session/callback/IPN routes and result pages exist; runtime activation depends on environment/provider setup.
- [x] Delivery quote endpoint and cart district quote flow exist.
- [x] Admin coupon create/list/detail/edit screens and APIs exist. Coupon data supports global/category/product scope, percent/fixed value, eligible category/product, minimum spend, percentage cap, active/date/usage limits.
- [x] Public active-coupon endpoint exists. Cart has coupon list and individual plus “Claim & Apply Eligible Coupons” action; coupon previews include eligible/item breakdown data.
- [x] Coupon application supports guests and signed-in users. Server calculation reloads product/variant/coupon data, checks eligibility/minimum, and applies deterministic multiple coupon rules per eligible item with per-line/cart caps (`src/lib/coupon/coupon-discount-engine.ts`).
- [x] Order creation revalidates submitted coupon codes and rebuilds order prices/discounts server-side; coupon codes and coupon/item discount breakdowns are persisted. Usage records are part of order transaction; order status/payment services contain usage release paths on cancellation/failure.
- [x] Product details client has available-offer/claim state; cart checks the local `claimedCouponCode` key and attempts eligible application.
- [x] KinzoBot has a mounted floating launcher, dismissible greeting, opened chat panel, product/coupon response cards, and API/context modules. Coupon context includes active rules and scope names from `KinzoBot`/`src/app/api/kinzobot/route.ts` and services.
- [x] Admin/owner areas cover catalog, inventory, orders, customers/admin accounts, coupons, homepage banners/content, delivery, sales reports, profile and audit/security pages.
- [x] Auth endpoints, session/auth providers, role guards, image upload endpoints, and admin API route families are present.

### Not Done / Incomplete / Needs Verification

- [ ] No separate public order tracking-by-order-number route/page was found. Signed-in order history at `/account` is present; shipment model fields alone do not provide a public tracking interface.
- [ ] `Review`, `Notification`, `Refund`, and `Shipment` models are in the contract, but no corresponding complete customer review/notification/refund/shipment-management page and API family was found in the route inventory. Some order detail UI may expose shipment fields; this is not a general tracking module.
- [ ] No persistent “claimed coupon” entity/model or dedicated claim API was found. Product claim state uses browser `localStorage`; the coupon is actually validated/applied in the cart and again at order submission.
- [ ] Guest coupon per-user usage limits cannot be associated with a guest account in the same way as signed-in usage. The code enforces global usage limit and eligible spend; per-user tracking is based on user ID when present.
- [ ] Coupon scope in the stored schema is one `categoryId` for `CATEGORY` coupons, whereas `productIds` can contain several products. Do not design multi-category selection as existing data capability without changing the schema/service.
- [ ] Currency is effectively BDT in order/coupon paths inspected. Multi-currency checkout is not established by this inventory.
- [ ] The Figma visuals, copy, breakpoints and accessibility behavior described in Section 4 are a design blueprint; there are no Figma source files or authoritative design tokens in this repository.
- [ ] Payment gateway credentials, callback allowlists, live merchant account behavior, image-provider credentials, Redis availability, database indexes/data, and deployed environment settings are not verified by source inspection.
- [ ] `README.md` is default create-next-app boilerplate plus a KINZO heading; it is not a full product or deployment guide. `PROJECT_AUDIT_AND_GAPS.md` contains older audit statements that conflict with current code (for example guest checkout/coupon flows); treat it as stale until reconciled.
- [ ] `src/app/admin/page.tsx.dashboard-backup`, `src/app/admin/products/new/page.tsx.image-limit.backup`, API `.backup` files, and Prisma `.backup` contracts are present as backup artifacts, not active App Router files/routes.
- [ ] Route presence is verified, but all screens and integrations have not been exercised in a browser or against production services in this documentation task.

## 4. Detailed Figma Design Blueprint (Screens, Panels & States)

This section is a design handoff proposal grounded in the current page inventory. Use shared components and states; do not imply that proposed layouts already exist in code. Baseline frames: mobile 390×844, tablet portrait 768×1024 and landscape 1024×768, desktop 1440×900. Also test narrow 320px and wide 1920px. Respect safe areas, keyboard insets, and `prefers-reduced-motion`. Keep the current light palette and brand colors.

### Header & Navigation

- **Frames:** `StoreHeader/Desktop`, `StoreHeader/Mobile`, `StoreHeader/Tablet`; source components: `desktop-header.tsx`, `mobile-header.tsx`, `mobile-bottom-nav.tsx`.
- **Desktop (≥1024):** branded top navigation with search, category links, account entry, wishlist/cart indicators; constrain content to the existing wide storefront max width. Define default, search-focused, account menu, cart badge, admin-aware link, and scrolled states.
- **Tablet (640–1023):** compact header; show primary destinations and search without wrapping. Specify collapsed/expanded category navigation and landscape behavior.
- **Mobile (<640):** compact top bar and fixed bottom navigation. Keep page content clear of bottom-nav safe area. Define menu open/closed, search open, active route, cart-count, signed-in/guest states.
- **States/data:** category loading/error/empty, long category labels, zero/many cart items, logged-out versus authenticated. No new navigation behavior should be implied beyond links actually present.

### Home, Category, Brand, Product Listing & Search

- **Frames:** `Store/Home`, `Store/Category Index`, `Store/Category Listing`, `Store/Brand Index`, `Store/Brand Listing`, `Store/Product Listing`, `Store/Search Results`; source paths in Section 2.
- **Structure:** header; optional banner/hero; section title and supporting text; filter/sort controls where present; responsive product grid using compact product cards; pagination/load behavior as found by inspecting each page before implementation.
- **Responsive:** mobile one/two-column cards based on content density; tablet two/three columns; desktop three/four/five columns based on available width. Avoid fixed card widths and horizontal overflow.
- **States:** loading skeleton, no products/no search results, service error/retry, filters active, unavailable/out-of-stock product, image fallback, sale/compare price, wishlist selected, add-to-cart feedback. Label any state not currently present in the code as a design addition rather than implemented behavior.
- **Data:** product name/image/price/compare price/status/availability/category/brand and merchandising flags as returned by current services.

### Product Details (`/products/[slug]`)

- **Structure:** breadcrumb; image gallery; name, price/compare price and availability; variant selection; description; offer area near price/buy controls; Add to Cart and Buy Now actions; supplementary details as currently supplied by the page.
- **Offer states:** no eligible offer; eligible global/category/product coupon; minimum spend unmet; claimed in browser; claim confirmation; expired/unavailable after cart revalidation. Show code, discount form, min spend, cap and scope. Clarify that “Claim” stores a local code and checkout revalidates it.
- **Responsive:** mobile stacked gallery/content with bottom purchase controls only if the current interaction supports them; tablet split when space permits; desktop gallery/content columns. Preserve variant selection and CTA access under mobile viewport/keyboard.
- **Other states:** loading, product not found/unpublished, image loading/failure, variant unavailable, quantity/stock changes.

### Cart & Order Summary (`/cart`)

- **Structure:** cart item rows with image/name/variant/price/quantity/remove; summary card with item subtotal, coupon input and active coupon list, per-coupon and per-item discount lines, shipping quote, total and checkout fields/actions.
- **Formula:** `subtotal - total eligible coupon discount + delivery quote + tax (currently order service sets tax to 0) = estimated/order total`. The server recalculates prices, coupon rules and shipping on order creation. Never design client totals as authoritative.
- **Multi-coupon:** show individual eligible conditions (scope, min spend, cap), individually applied state, “Claim & Apply Eligible Coupons” bulk action, skipped/ineligible reason, deterministic breakdown by coupon and item. The calculator sorts coupon codes and applies each to remaining eligible line capacity; each line discount cannot exceed its line subtotal.
- **Responsive:** mobile item cards and stacked summary, sticky checkout affordance only if it does not obscure cart rows/bottom nav; tablet two-column where safe; desktop cart plus sticky summary. At narrow widths, place coupon card/list inside summary without horizontal scrolling.
- **States:** empty cart; loading; guest/signed-in; quote loading/unavailable/no quote; invalid coupon; minimum not met; no eligible item; active/applied/partially skipped coupon; cart edits invalidate/revalidate preview; submitting; validation error; success. Checkout address fields include full name, Bangladesh phone, address line, area, city, district, optional guest email, payment selection. COD and SSLCOMMERZ are the cart UI choices found; other methods accepted by schema are not necessarily selectable in this UI.

### Checkout & Order Tracking

- **Current location:** checkout is part of `cart-page-client.tsx` on `/cart`; no separate `/checkout` page was found. Guest/signed-in distinction and form states belong to the cart screen.
- **Figma frames:** `Checkout/Guest`, `Checkout/Signed In`, `Checkout/Address Error`, `Checkout/Quote Error`, `Checkout/Order Submitting`, `Checkout/Order Result`; use only flows supported by API outcomes.
- **Payment result pages:** `/payment/success`, `/payment/failed`, `/payment/cancelled`; provide clear order/payment status, next action, and account/continue-shopping path consistent with existing behavior.
- **Order history:** `/account` list/detail states; empty orders, loading/error, pending/confirmed/processing/shipped/delivered/cancelled, payment pending/paid/failed. Show coupon breakdown and delivery charge if supplied by API.
- **Tracking:** public guest tracking screen is pending/not present. If planned, design as a separate proposed frame with order number plus verification; do not present it as implemented without route/API work.

### KinzoBot Floating Bubble & Opened Chat Panel

- **Sources:** launcher/greeting `src/components/store/deferred-kinzobot-widget.tsx`, mounted in `src/app/(store)/layout.tsx`; panel `KinzoBot/widget.tsx`; assistant endpoint `src/app/api/kinzobot/route.ts`.
- **Mobile:** floating 48–50px trigger above the bottom navigation/safe area; greeting pill width around 220–230px with concise Bengali prompt and dismiss `×`; opened card uses viewport width minus 24px, 12px side/bottom margins, max-height about 75dvh. Keep input visible above keyboard and prevent page horizontal overflow.
- **Tablet:** floating card around 340–360px wide, max-height ~75vh; place within 16px+ safe margins and avoid covering key cart/nav controls.
- **Desktop:** floating card around 350–370px wide, height capped around 440px and 72vh; bottom/right inset 16–24px. Keep launcher/bubble z-layer above content but below blocking dialogs.
- **Panel hierarchy:** slim brand header/close control; scrollable conversation and compact quick prompts; product/coupon result cards; compact message input/send. Define closed, greeting-visible, greeting-dismissed, opened/empty conversation, loading, response, error, product result, coupon result/copy feedback, purchase form, and close states.
- **Visual tone:** light white/slate panel, subtle border/shadow, indigo controls; avoid modal backdrop/full-screen takeover. Keep keyboard focus visible and close/send controls accessible.

### Admin / Owner Panel & Sub-Panels

- **Shared shell:** `src/components/admin/admin-shell.tsx`; sidebar expands on desktop hover and mobile menu state; active route, role-based navigation and logout controls. Design compact collapsed/expanded desktop, tablet drawer, mobile overlay/drawer, scrollable navigation, and page content header.
- **Dashboard `/admin`:** summary metric cards, recent orders/status/payment rows, loading/empty/error. Define responsive card grid and compact mobile table/card alternative.
- **Orders:** `/admin/orders`, `/unconfirmed`, `/confirmed`, `/[orderId]`; list filters/search/status, detail address/items/totals/coupon breakdown/payment/shipping/admin note/status transitions. Define pending/confirmed/processing/shipped/delivered/cancelled and COD/online payment states with confirmation dialogs/errors.
- **Catalog:** products list/create/edit (including images, SEO, status, category/brand, prices, variants, stock/flash-sale flags); category list/create/edit (images, parent and home/collection visibility); brand list/create/edit. Define validation, upload, duplicate slug, save/error and empty states.
- **Inventory:** overview, low-stock list, product adjustment and movement history; include available/reserved quantities, adjustment reason, validation, history empty/error.
- **Customers/Admins:** searchable customer list and details/status controls; owner admin list/role change. Use permission-denied, suspended/active, empty, loading and confirmation states. Do not design session telemetry as present unless backed by actual response fields.
- **Coupons:** list/filter/status, create/edit/detail/usage. Form fields: code, description, scope (`GLOBAL`/`CATEGORY`/`PRODUCT`), one category or selected products, discount type/value, min eligible spend, optional percentage cap, usage/per-user limits, start/expiry, active. Include field validation, invalid scope selection, date boundary, usage exhausted, saving/success/error states.
- **Homepage:** banner/content configuration and top-selling product selection/order; include banner active/date/position/image/mobile image/target URL and save/reorder states.
- **Delivery:** zones/areas/settings and charges; forms for district/area and charge, duplicate-area/validation/saving states.
- **Reports:** summary and breakdowns, date filters and CSV export, loading/empty/error/export feedback.
- **Profile & Security:** profile/session logout actions; security audit list/search/action filters. Keep owner-only access indicators distinct from admin access.
- **Breakpoints:** mobile full-width forms/cards and drawer navigation; tablet two-column forms where fields fit; desktop sidebar plus content, tables with a card fallback for narrow screens. Every screen needs loading, empty, error, validation, permission and save-success states where applicable.

## 5. Figma-to-Code Implementation Guide

1. Create Figma pages named `00 Foundations`, `01 Storefront`, `02 Checkout`, `03 Account`, `04 Admin`, `05 KinzoBot`, `06 States`. Use frames named `Store/Home/Desktop`, `Store/Home/Mobile`, `Cart/Guest/AppliedCoupons/Tablet`, `Admin/Coupons/Edit/Desktop`, etc.
2. Define reusable components with code-aligned names: `StoreHeader`, `MobileBottomNav`, `ProductCard`, `OfferPill`, `CartLineItem`, `CouponCard`, `OrderSummary`, `AddressForm`, `PaymentMethodSelector`, `AdminSidebar`, `AdminDataTable`, `FormField`, `StatusBadge`, `KinzoBotLauncher`, `KinzoBotPanel`. Use component variants for viewport, auth state, loading/error/empty, selection and active status.
3. Define tokens from actual `src/app/globals.css` first: light background/foreground/card/muted/border, primary indigo, secondary orange, typography, radii, spacing, focus rings, shadows, elevation, motion. Record proposed additions separately from current CSS values. Ensure contrast and keyboard focus in all variants.
4. Safe implementation order: foundations/tokens → shared storefront header/footer and cards → browsing screens → product detail and offer → cart/order summary and responsive states → payment result/account views → KinzoBot → admin shell → admin route screens → API-backed validation/error polish.
5. Before translating a frame, inspect its existing page/component, data contract, server action/API and state ownership. Keep business calculations server-authoritative; Figma specifies presentation, not coupon eligibility, prices or order totals.
6. Implement one route family at a time, preserve route paths and interaction contracts, use existing services/provider state, and avoid editing schema/API behavior as a visual-only task. Add responsive behavior at the shared component boundary where possible.
7. Review at 320, 390, 768, 1024, 1440 and 1920px; test keyboard/safe-area behavior, long text, empty/loading/error states, reduced motion, keyboard-only navigation and screen-reader labels. Verify TypeScript/lint/build with project commands before merging. The exact checks should follow repository guidance at implementation time.
