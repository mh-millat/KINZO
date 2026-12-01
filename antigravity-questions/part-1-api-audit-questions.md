# Part 1: Remaining Admin & Security API Audit — Questions

I have completed the read-first inspection of all 6 areas (`Brands`, `Delivery Settings`, `Homepage & Banners`, `Sales Reports`, `Admin Management`, and `Security Audit`).

Before making any code edits, please answer the following questions where multiple valid options or unclear business rules exist.

---

## 1. Brands API
Files inspected:
- `src/app/api/admin/brands/route.ts`
- `src/app/api/admin/brands/[brandId]/route.ts`
- `src/lib/brand/brand-validation.schema.ts`
- `src/lib/brand/brand.service.ts`

**Q1.1 (`logoUrl` validation):**
`createBrandSchema` and `updateBrandSchema` currently validate `logoUrl` with `z.string().url().nullable().optional()`, which allows any URL scheme (including `http://`) and has no max length. Should `logoUrl` be:
- **(A)** Restricted to `https://` URLs with a max length (e.g. `2048`), OR
- **(B)** Verified via Cloudinary upload (`logoPublicId` + `verifyUploadedProductImage`, similar to products and banners)?

**Q1.2 (`createBrandSchema` strictness):**
`updateBrandSchema` uses `.strict()`, while `createBrandSchema` does not. Should we add `.strict()` to `createBrandSchema` as well so unknown fields are rejected with `400`?

**Q1.3 (`deleteBrand` concurrency):**
`deleteBrand` currently checks `products.findOne({ brandId: id })` and then `brands.deleteOne({ _id: id })` outside a transaction (leaving a TOCTOU race if a product is created concurrently). Should we wrap `deleteBrand` in `runMongoTransaction` (like `admin-management.service.ts` does)?

---

## 2. Delivery Settings API
Files inspected:
- `src/app/api/admin/delivery-settings/route.ts`
- `src/lib/shipping/delivery-settings.service.ts`

**Q2.1 (Permissions):**
Currently both `GET` and `PATCH` on `/api/admin/delivery-settings` allow `OWNER` and `ADMIN` (`hasAdminAccess`). Should `PATCH` (updating delivery charges) remain `OWNER` + `ADMIN`, or be restricted to `OWNER` only?

**Q2.2 (Partial updates on `PATCH`):**
`settingsSchema` currently requires both `insideDhakaChargeMinor` and `outsideDhakaChargeMinor` on `PATCH`. Should `PATCH` continue requiring both fields, or allow partial updates (updating only one field at a time)?

---

## 3. Homepage & Banners API
Files inspected:
- `src/app/api/admin/homepage/banners/route.ts`
- `src/app/api/admin/homepage/banners/[bannerId]/route.ts`
- `src/app/api/admin/homepage/top-selling/route.ts`
- `src/lib/admin/admin-homepage-validation.schema.ts`
- `src/lib/admin/admin-homepage.service.ts`

**Q3.1 (Banner image ownership on `PATCH`):**
In `PATCH /api/admin/homepage/banners/[bannerId]`, if `imagePublicId` and `imageUrl` are sent in the body, `verifyUploadedProductImage(..., auth.user.id)` checks that the *currently editing* admin is the original Cloudinary uploader (`kinzo_uploader_id === auth.user.id`). If Admin B edits the title/CTA of a banner created by Admin A and the client submits the existing `imagePublicId`/`imageUrl`, it will fail with `403`. Should we:
- **(A)** Skip `verifyUploadedProductImage` when `imagePublicId` and `imageUrl` are unchanged from the existing banner document (and only verify when the image is newly changed), OR
- **(B)** Keep strict uploader verification on any `PATCH` that includes image fields (meaning the frontend must omit `imagePublicId`/`imageUrl` when unchanged)?

**Q3.2 (Cloudinary cleanup):**
When a banner is deleted (`DELETE`) or its image is replaced (`PATCH`), should the old Cloudinary image be left untouched (to avoid breaking if the same image is reused elsewhere), or should it be deleted?

**Q3.3 (Banner count limit):**
`getActiveHomepageBanners()` limits results to 10, while `POST` has no limit on total banners in `store_banners`. Should there be a maximum limit on total or active banners (e.g. 20 or 10)?

---

## 4. Sales Reports API
Files inspected:
- `src/app/api/admin/sales-reports/route.ts`
- `src/app/api/admin/sales-reports/export/route.ts`
- `src/lib/admin/admin-sales-reports-validation.schema.ts`
- `src/lib/admin/admin-sales-reports.service.ts`

**Q4.1 (Custom date range maximum span):**
`adminSalesReportFilterSchema` allows `range=custom` with any valid `fromDate <= toDate` and no maximum span (e.g., an admin could query 50 years). What maximum span should we enforce for `custom` (e.g., `90` days, `366` days, or `730` days)?

**Q4.2 (CSV export truncation behavior):**
`getAdminSalesReportExportRows` silently caps exports at `10,000` rows. If more than `10,000` orders match the date range, should the export endpoint:
- **(A)** Return a `400`/`422` error telling the admin to narrow the date range, OR
- **(B)** Keep the `10,000` row cap and include a response header (e.g. `X-Export-Truncated: true`)?

**Q4.3 (Export audit logging):**
Should `GET /api/admin/sales-reports/export` record an entry via `writeAdminAuditLog` whenever an admin exports sales data?

---

## 5. Admin Management API
Files inspected:
- `src/app/api/admin/admins/route.ts`
- `src/app/api/admin/admins/members/route.ts`
- `src/app/api/admin/admins/[userId]/role/route.ts`
- `src/lib/admin/admin-management-validation.schema.ts`
- `src/lib/admin/admin-management.service.ts`

**Q5.1 (Audit log consistency in `updateManagedAdminRole`):**
Currently `updateManagedAdminRole` inserts directly into `admin_logs` with `resourceId` as an `ObjectId` (whereas `writeAdminAuditLog` stores `resourceId` as a `string`), hardcodes `metadata.revokedSessionCount` to `"all active sessions"` instead of the actual `modifiedCount`, and ignores `x-forwarded-for`. Should we switch it to use `writeAdminAuditLog` (with `session` passed in) and log the actual `modifiedCount`?

**Q5.2 (`/api/admin/admins/members` 401 vs 403):**
`GET /api/admin/admins/members` currently returns `403` for both unauthenticated and non-OWNER requests (unlike `/api/admin/admins` which returns `401` then `403`). Can we standardize it to `401` (unauthenticated) / `403` (non-OWNER) and add `export const runtime = "nodejs"`?

---

## 6. Security Audit API
Files inspected:
- `src/app/api/admin/security/audit/route.ts`
- `src/lib/admin/admin-audit-validation.schema.ts`
- `src/lib/admin/admin-audit.service.ts`

**Q6.1 (`metadata` projection in `getAdminAuditLogs`):**
`getAdminAuditLogs` currently discards all `metadata` fields except `previousRole`, `newRole`, and `revokedSessionCount`. Once audit logging is added to Brands, Delivery Settings, Homepage/Banners, etc., their `metadata` will be stripped. How should `getAdminAuditLogs` return `metadata`?
- **(A)** Return a sanitized shallow/safe representation of `metadata` (preserving primitive/safe values while stripping any sensitive keys if present), OR
- **(B)** Return `metadata` as stored (since `writeAdminAuditLog` only records safe audit metadata, and `ipAddress`/`userAgent` are already excluded by projection)?

**Q6.2 (Additional filters & pagination bounds):**
Should `adminAuditListSchema` also support filtering by `resourceType` (e.g. `BRAND`, `DELIVERY_SETTINGS`, `BANNER`, `USER`) and/or date range, and should `page` have a tighter max bound than `1,000,000` (which allows `skip` up to ~100M)?
