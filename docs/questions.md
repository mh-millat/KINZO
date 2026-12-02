# KINZO Storefront & Admin Confirmation Questions

Please review the questions below and add your answers in the `Answer:` space beneath each item.

1. **Product Card `Buy Now` Behavior for Variant Products (`hasVariants: true`)**
   - Currently, clicking `Buy Now` on a product card with size/color variants navigates to `/products/[slug]` so the customer can pick their size before going to `/cart`, whereas single-variant/no-variant products are added immediately to the cart and redirected to `/cart`.
   - Should we keep this behavior, or should `Buy Now` on variant products auto-select the first in-stock variant and go straight to `/cart`?
   - **Answer:** 
   Keep the current behavior (hasVariants: true navigates to /products/[slug] so the customer selects their size/color first, and single-variant/no-variant products add immediately and go straight to /cart or /checkout without any 404). For fashion and footwear, customers must pick their exact size before ordering to avoid wrong-size returns.

2. **Randomized Category Blocks on Homepage (`showOnHome: true`)**
   - Currently, `showOnHome` category blocks are shuffled on every page request (`force-dynamic`) and display up to 6 stocked products in a single horizontal row (`xl:grid-cols-6`).
   - Do you want the category block order randomized on every reload, or seeded per day (like `dailyRank`) so the order stays consistent throughout a browsing session?
   - **Answer:**
   Keep it randomized on every reload (force-dynamic) as it is right now, so every visit feels fresh and dynamically surfaces all Admin/Owner-enabled categories. 

3. **"Our Collection" Empty-Product Categories**
   - Currently, `Our Collection` shows all active categories with `showInCollection: true` even if a category does not yet have published products (e.g., upcoming collections).
   - Should `Our Collection` continue showing all `showInCollection: true` active categories, or hide categories that currently have 0 published products?
   - **Answer:** 
   Continue showing all active categories where showInCollection: true (as long as Admin/Owner enabled them), so Admin/Owner has full control over what appears in Our Collection—even for upcoming categories—while keeping the bottom category product blocks strictly limited to categories with stocked products.

4. **Default `showInCollection` and `showOnHome` Values for Newly Created Categories**
   - Currently, newly created categories default to `showInCollection: true` and `showOnHome: true` in `/admin/categories`, and existing categories without those fields are treated as `true` until toggled off.
   - Should new categories continue defaulting to `true` for both, or default to `false` until explicitly enabled?
   - **Answer:**
   Keep defaulting both showInCollection and showOnHome to true for newly created categories, so any new category added by Admin/Owner automatically shows up on the homepage without extra clicks, and can still be toggled off anytime in /admin/categories. 

5. **Flash Sale Pricing & Variant Products**
   - Currently, `/admin/products` lets `ADMIN` and `OWNER` toggle `isFlashSale` and edit `basePriceMinor` / `comparePriceMinor` inline, and `/shop?flashSale=true` filters strictly by `isFlashSale: true`.
   - For products that have size variants with per-variant pricing, should the inline `Sale Price` modal also allow updating all active variant prices at once or keep variant price edits on `/admin/products/[productId]/edit`?
   - **Answer:**
   Allow the inline Sale Price modal in /admin/products to optionally apply the updated sale price across all active variants at once (with an option/checkbox), while keeping individual per-variant price edits available on /admin/products/[productId]/edit. 

6. **Category Page & Shop Page Container Width**
   - Currently, the navbar, homepage (`/`), and footer use `w-full max-w-[1680px]`.
   - Would you also like `/shop`, `/categories/[slug]`, and `/search` expanded from `max-w-6xl` to `max-w-[1680px]` to match the homepage and navbar width?
   - **Answer:**
   Yes, expand /shop, /categories/[slug], and /search to w-full max-w-[1680px] mx-auto px-3 sm:px-5 lg:px-6 with the same compact text-xs 6-column product grid (xl:grid-cols-6) so the entire storefront has a unified full-screen width. 
