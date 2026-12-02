# KINZO Storefront & Member Account Redesign — Audit & Questions

This document captures codebase findings and clarifying questions across all 5 planned modules before any UI, API, schema, or style changes are made.

---

## 1. Navbar & Logo
Files inspected:
- `src/components/shared/kinzo-logo.tsx`
- `public/images/kinzo-logo.png`
- `src/components/store/header/store-header.tsx`
- `src/components/store/header/desktop-header.tsx`
- `src/components/store/header/mobile-header.tsx`
- `src/components/store/header/mobile-bottom-nav.tsx`

### Findings
- `public/images/kinzo-logo.png` is a single static raster PNG (`193,884` bytes), while `KinzoLogo` currently renders it directly without theme-aware wordmark/tagline coloring (`#F8FAFC` in dark mode, `#0F172A` in light mode).
- `DesktopHeader` currently uses a single-row floating `.glass-nav` bar (`Categories` dropdown, `Shop`, `Brands`, search form, `Wishlist`, `Cart`, `Account`, `ThemeToggle`, and role-gated `Owner Panel` / `Admin Panel`). There is no bottom slim category strip yet.
- There is no dedicated `/track-order` route yet (orders are currently viewed at `/account`).
- In the category strip (`All`, `T-Shirts`, `Hoodies`, `Shoes`, `Loafers`, `New Arrivals`, `Flash Sale`), `New Arrivals` and `Flash Sale` do not currently have dedicated routes or query filters in `src/lib/store/storefront-listing.service.ts`.

### Questions
1. **Theme-Aware Logo Rendering:** Since `public/images/kinzo-logo.png` is a single raster image, should we:
   - **(A)** Render the `kinzo-logo.png` emblem/mark alongside a theme-aware SVG/HTML `KINZO` wordmark + tagline (`text-[#F8FAFC]` in dark mode, `text-[#0F172A]` in light mode), OR
   - **(B)** Keep `kinzo-logo.png` only (and provide a separate light/dark PNG or CSS invert)?
2. **Track Order Link:** Should **Track Order** in the top bar link to `/account` (the existing authenticated order history page), or do you want a new public `/track-order` lookup page (e.g., by `orderNumber` + phone)?
3. **Live Search Behavior:** Currently the search bar submits a standard `GET /search?q=...` form. For "wide live search input", should typing show an instant debounced dropdown of matching products (via `/api/store/products` or a new search query endpoint) *plus* `Enter` to `/search?q=...`, or keep form submit only?
4. **Bottom Category Strip Mapping:** Should `T-Shirts`, `Hoodies`, `Shoes`, `Loafers` map to `/categories/<slug>` (or `/categories?category=<slug>`) dynamically from active DB categories or as fixed quick-links? And how should `New Arrivals` (e.g., sorted by `publishedAt DESC`) and `Flash Sale` (e.g., products where `comparePriceMinor > basePriceMinor`) be queried?

---

## 2. Homepage & Category Pages
Files inspected:
- `src/app/(store)/page.tsx`
- `src/lib/store/storefront.service.ts`
- `src/components/store/layout.tsx`
- `src/app/(store)/categories/page.tsx`
- `src/app/(store)/categories/[slug]/page.tsx`

### Findings
- `src/components/store/layout.tsx` renders `<StoreHeader />` and `<main>`, with **no footer** yet.
- `src/app/(store)/page.tsx` currently renders `store_banners`, `Top Selling`, and `Shop by Category` sections, but does not yet have a trust strip, square visual category tiles, `New Arrivals` / `Trending Footwear / Best Sellers` sections, or mid-page collection banners.
- `src/app/(store)/categories/page.tsx` still uses the older `aspect-[4/3]` category cards and `bg-card` styling, whereas `src/app/(store)/categories/[slug]/page.tsx` uses `CompactProductCard`.

### Questions
5. **Footer Content (`StoreLayout`):** For the 4-column dark glass footer, what exact links/details should appear in the 4 columns (e.g., Brand summary, Shop links, Customer Care/Policies, Contact info/Socials + Copyright)?
6. **Mid-Page Collection Banners & Hero Fallback:** When no custom banners are uploaded in `store_banners`, what default copy/CTA/theme should appear on the compact hero banner and the mid-page collection banners?
7. **Section Product Selection:**
   - Should **New Arrivals** automatically query the latest published products (`publishedAt DESC`), and **Best Sellers / Trending Footwear** use `getTopSellingProducts()` (plus footwear category fallback)?
   - On `/categories/[slug]` and `/categories`, should the top section banner display the category's uploaded banner image (or default minimal banner if none is uploaded)?

---

## 3. Banner Upload & Prisma/MongoDB Schema
Files inspected:
- `src/app/admin/homepage/page.tsx`
- `src/lib/admin/admin-homepage.service.ts`
- `src/lib/admin/admin-homepage-validation.schema.ts`
- `src/app/admin/categories/page.tsx`
- `src/lib/category/category.service.ts`
- `src/lib/category/category-validation.schema.ts`
- `src/prisma/contract.prisma`

### Findings
- `store_banners` currently has no `placement` / `type` field (`HERO` vs `PROMO` / `MID_PAGE`)—`getActiveHomepageBanners()` returns all active banners together.
- `categories` (`src/prisma/contract.prisma` lines 96–108, `category-validation.schema.ts`) currently has `imageUrl: String?` (used for category thumbnail), but **no** `imagePublicId`, `bannerUrl`, or `bannerPublicId` fields, and `src/app/admin/categories/page.tsx` only accepts a manual URL string rather than a Cloudinary file upload.
- `src/lib/upload/cloudinary.service.ts` (`verifyUploadedProductImage`) currently restricts `publicId` to `kinzo/products/`.

### Questions
8. **Homepage Banner Placement:** To distinguish **Hero** banners from **Mid-Page Collection/Promo** banners in `/admin/homepage`, should we add a `placement` field (e.g., `"HERO" | "MID_PAGE"`) to `homepageBannerSchema` and `store_banners` (defaulting existing banners to `"HERO"`)?
9. **Category Thumbnail vs Category Banner:** On `Category` (`categories` collection & `src/prisma/contract.prisma`), do you want:
   - **(A)** Two separate Cloudinary-backed fields: `imageUrl`/`imagePublicId` (square tile thumbnail) AND `bannerUrl`/`bannerPublicId` (top section banner on `/categories/[slug]`), OR
   - **(B)** A single `imageUrl`/`imagePublicId` reused for both?
10. **Cloudinary Upload Folder & Verification:** Should category/banner uploads continue using `kinzo/products/` (for zero-risk backward compatibility with `verifyUploadedProductImage`), or should `cloudinary.service.ts` allow `kinzo/banners/` and `kinzo/categories/` prefixes too?

---

## 4. Optimistic UI & Cart/Wishlist State
Files inspected:
- `src/components/store/product/compact-product-card.tsx`
- `src/components/store/product/product-details-client.tsx`
- `src/components/store/cart/cart-page-client.tsx`
- `src/app/(store)/wishlist/page.tsx`
- `src/lib/sweetalert.ts`

### Findings
- `CompactProductCard` (`handleQuickAdd` and `handleWishlist`), `ProductDetailsClient`, `CartPageClient` (`updateQuantity`, `removeItem`, `clearCart`), and `WishlistPage` currently await the `fetch(...)` response (with `disabled` / busy state) *before* updating local UI state and cart badge count.
- `CompactProductCard` does not know on initial render whether a product is already in the user's wishlist (it initializes `useState(false)`), and clicking the heart icon only calls `POST /api/wishlist` (it does not toggle/remove via `DELETE /api/wishlist/items/[productId]`).
- `src/lib/sweetalert.ts` is already centered (`position: "center"`), `#151922` glass-styled, compact, and responsive.

### Questions
11. **Global Cart/Wishlist Context vs Custom Events:** To make Add to Cart, quantity +/-, item removal, and Wishlist toggles truly instant across navbar badge + `/cart` + `/wishlist` + product cards with clean rollback on API failure:
    - Should we introduce a lightweight client `StorefrontStateProvider` (React Context in `StoreLayout`) holding live `cart` + `wishlistProductIds` state with optimistic updates and automatic rollback + `showErrorToast` on failure?
12. **Optimistic Feedback Style:** When an optimistic Add to Cart or Wishlist toggle succeeds, should we skip blocking/modal SweetAlerts (relying on instant badge/icon animation) and only show a glassy SweetAlert dialog when an error/rollback occurs, OR still show a quick non-blocking notification?
13. **Guest Wishlist:** Currently `/api/wishlist` requires authentication (`401` redirects to `/login`). Should guest wishlist clicks prompt/redirect to `/login` (preserving current auth rule), or also support `localStorage` guest wishlist with login sync like guest cart?

---

## 5. My Orders & Auth/Theme Setup
Files inspected:
- `src/app/(store)/account/page.tsx`
- `src/app/(store)/profile/page.tsx`
- `src/app/(store)/login/page.tsx`
- `src/app/layout.tsx`
- `src/app/globals.css`

### Findings
- `src/app/(store)/profile/page.tsx` was recently aligned to the compact `.glass-card` design of `/admin/profile`, whereas `src/app/(store)/account/page.tsx` (My Orders) still has larger `p-5` / `h-16 w-16` thumbnails, `rounded-xl` cards, and older spacing (`py-10`, `text-sm`, `text-xl`), plus a couple of encoding artifacts (`Ã°Å¸â€ºÂ Ã¯Â¸Â `, `Ã°Å¸â€œÂ¦`) in empty-state / fallback boxes.
- `src/app/(store)/account/page.tsx` already has `Logout` and `Logout Other Devices` buttons in its header, which can be tightened to match the compact `text-xs` proportions of `/admin/profile`.
- `src/app/(store)/login/page.tsx` already redirects standard `MEMBER` logins to `/` with `router.refresh()`.

### Questions
14. **My Orders (`/account`) vs Profile (`/profile`) Navigation:** Should **My Orders** (`/account`) remain a separate page linked from `/profile` and the navbar, OR should `/account` also include a quick link/tab to **Profile** (`/profile`) with matching compact header actions (`Logout`, `Logout Other Devices`, `Profile`)?
15. **Order Item Thumbnail Fallbacks:** On `/account` (My Orders), when `item.image` is `null` or fails to load (`onError`), should we render a clean `w-9 h-9` / `w-10 h-10` `#151922` placeholder box with a `lucide-react` `Package` icon (replacing the broken emoji characters)?
16. **Color Tokens & Light Mode:** In `src/app/globals.css`, dark mode uses `#0D0F14` / `#151922` + `#6C47FF` + `#F59E0B`. Confirm whether light mode should keep `#F8FAFC` / `#FFFFFF` surfaces with `#0F172A` text and the same `#6C47FF` / `#F59E0B` accents.
