# KINZO 4-Step Master Plan — Answers

### Q1 — Exact four-color Light Mode palette

**Answer:**
Use a clean, high-contrast 4-color Light Mode palette while keeping `color-scheme: light` permanently locked:
- **Primary / Brand & Accent:** `#4F46E5` (indigo-violet for primary actions, active states, and colorful accents)
- **Secondary / Highlight Accent:** `#EA580C` (warm burnt-orange for badges, highlights, and secondary accents)
- **Light Surface / Background:** `#F8FAFC` page background with `#FFFFFF` crisp card/surface containers (preserving existing tokens where they align)
- **Text / Contrast:** `#0F172A` primary dark text and `#475569` secondary text, ensuring strong readability/contrast on light surfaces and light/white text on rich/dark-tinted navbar and footer surfaces.

### Q2 — Color treatment for desktop/mobile navbar and footer

**Answer:**
- Make both the **desktop navbar**, **mobile navbar**, and **footer** colorful (not plain white) using rich primary/accent styling (`#1E1B4B` / `#4F46E5` tone with clean contrast text and subtle accent highlights).
- Keep desktop navbar, mobile navbar, and footer visually cohesive in brand color so they feel part of one system, while keeping crisp contrast on all links, icons, and badges.

### Q3 — Selecting one homepage hero banner

**Answer:**
- Show **only one** hero banner on the storefront homepage: pick the **first active `HERO` banner by admin sort order** (with a clear fallback if none is marked).
- Keep Admin/Owner banner controls clean and intuitive without breaking existing banner CRUD or animations.

### Q4 — Heading and action-button treatment scope

**Answer:**
- Apply the **centered heading with dashed lines on both sides (`- - - -`)** and **centered action button below the product/card row** primarily to **homepage sections** (such as Our Collection, New Arrivals, and category rows on `/`).
- Keep `/shop`, `/search`, `/categories`, and `/categories/[slug]` clean and direct without cluttering filter/search toolbars or adding extra banners, while ensuring category and product listing grids remain **properly responsive across desktop, tablet, and mobile** viewports (no non-responsive overflow or broken column layout).

### Q5 — Category imagery removal scope

**Answer:**
- Remove **category banner images (`bannerUrl`)** from the storefront and Admin/Owner category forms/views (for example, category banner images like Shoes should not appear as banners).
- Keep existing **product detail images** completely untouched. For category tiles/cards, use a clean light-mode visual/icon or existing clean thumbnail without broken/unavailable `imgbb` error blocks, and only remove/hide whatever category image fields are unneeded in the UI without breaking existing data.

### Q6 — What to do with saved category image data

**Answer:**
- **Do NOT delete remote Cloudinary assets** and **do NOT run destructive database wipes**. Simply stop rendering/requiring category banners in the UI/forms (or keep existing database records safe unless explicitly requested later).

### Q7 — Category page content after banner removal

**Answer:**
- On `/categories/[slug]`, remove the category banner image/header block and begin **directly with a compact text-only category title/count and a responsive product grid** right after breadcrumbs—no extra banners.

### Q8 — Step 4 route-verification environment

**Answer:**
- Run **`npx tsc --noEmit`**, **`npm run build`**, and **route/build verification** to confirm zero TypeScript errors, zero build errors, and valid routes without exposing or needing any secrets/passwords in `answer.md`.

Execute Steps 1–4