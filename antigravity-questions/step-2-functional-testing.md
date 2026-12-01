# Step 2: Admin Panel & Storefront Functional Testing — Questions

Before running functional verification and fixing any functional bugs across the Admin Panel and Storefront (excluding SSLCOMMERZ payment flows and Step 5 visual UI redesign), please clarify the following business rules and testing scope:

---

## 1. Functional Testing Scope & Environment
**Q2.1 (Test environment & database):**
When we test Admin Panel and Storefront flows (creating/updating products, brands, categories, orders, cart, wishlist, COD checkout), should we:
- **(A)** Run tests against the local dev server (`npm run dev`) using the currently configured `.env.local` database (and clean up any test records afterward), OR
- **(B)** Use a separate test database / `MONGODB_DB_NAME`?

**Q2.2 (Browser vs API functional testing):**
Do you want Step 2 functional testing to include automated/manual browser verification of all UI flows (`src/app/admin/*` and `src/app/(store)/*`) in addition to API-level functional checks?

---

## 2. Admin Panel Business Rules
**Q2.3 (Dashboard `totalSalesMinor` definition):**
In `src/lib/admin/admin-dashboard.service.ts`, `totalSalesMinor` / `todaySalesMinor` / `lastSevenDaysSalesMinor` currently only count orders where `paymentStatus === "PAID"` and `status !== "CANCELLED"`.
For Cash on Delivery (`COD`) orders:
- Should `COD` orders count toward dashboard sales only after they are marked `PAID` (e.g., upon delivery), or should `DELIVERED` COD orders automatically set `paymentStatus = "PAID"`?

**Q2.4 (Admin/OWNER role UI behavior):**
In `src/components/admin/admin-shell.tsx`, should `ADMIN` users see only non-owner sections while `OWNER` sees `Admin Management` (`/admin/admins`) and `Security Audit` (`/admin/security`), and should navigating directly to `/admin/admins` or `/admin/security` as an `ADMIN` show a friendly access-denied state or redirect to `/admin`?

**Q2.5 (Orphaned Cloudinary images on product/banner delete):**
When an admin deletes a product or banner, should the associated Cloudinary image(s) be deleted from Cloudinary automatically, or preserved?

---

## 3. Storefront Business Rules (Non-SSLCOMMERZ / COD)
**Q2.6 (Guest vs Authenticated Cart & Wishlist):**
For Cart (`/cart`, `/api/cart/*`) and Wishlist (`/wishlist`, `/api/wishlist/*`):
- Are guest (unauthenticated) users expected to add items to cart/wishlist (e.g. via cookie/localStorage), or is login required?

**Q2.7 (COD Checkout flow & order status):**
In the Cash on Delivery (`COD`) checkout flow:
- What should the initial `status` and `paymentStatus` of a newly placed COD order be (e.g., `status: "PENDING"`, `paymentStatus: "PENDING"`)?
- Should inventory stock be deducted immediately upon placing a COD order, or only upon admin confirmation?
