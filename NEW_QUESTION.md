# KINZO Audit Questions

All questions NQ-001 through NQ-015 are **RESOLVED** by the answers in `NEW_ANSWER.md`. The original question descriptions below are retained for traceability; some of their earlier recommendations describe the state before you answered and are superseded by the answers.

## Resolution ledger

| ID | Status | Approved answer |
|---|---|---|
| NQ-001 | RESOLVED | Member-only order details/tracking; no public tracking lookup. |
| NQ-002 | RESOLVED | Optional shipping; allow direct delivery from CONFIRMED. |
| NQ-003 | RESOLVED | One coupon; minimum/discount apply to eligible subtotal; server revalidation. |
| NQ-004 | RESOLVED | Dedicated status timeline; exact schema proposal requires approval. |
| NQ-005 | RESOLVED | Verified SSLCOMMERZ payment sets payment PAID and order CONFIRMED. |
| NQ-006 | RESOLVED | COD starts PENDING; admin confirms; verified online payment confirms; no automatic legacy migration. |
| NQ-007 | RESOLVED | Retire superseded questions; keep only material decisions. |
| NQ-008 | RESOLVED | PROCESSING is readable for existing records only; add no new transition. |
| NQ-009 | RESOLVED | Approve exact history model/index and Order.paymentMethod contract field; no existing-order rewrite. |
| NQ-010 | RESOLVED | Dedicated test MongoDB plus API and browser checks. |
| NQ-011 | RESOLVED | Keep and verify current rate limits only. |
| NQ-012 | RESOLVED | Separate banner/brand folders; add host ingress limits once deployment target is known. |
| NQ-013 | RESOLVED | Keep paid-only reporting; count delivered COD after payment is PAID. |
| NQ-014 | RESOLVED | Only ADMIN/OWNER cancel unpaid PENDING COD; no member or paid-order cancellation pending refund approval. |
| NQ-015 | RESOLVED | Use payment method ONLINE and provider SSLCOMMERZ; store actual channel only if safely available. |

No unanswered business questions remain in this file. Deployment-target details and test-environment availability are operational prerequisites, not unanswered option selections.

## NQ-001 — Member order details and tracking

- **Related feature:** Member order history, order details, and tracking.
- **Existing implementation:** `/account` lists the signed-in user's orders through `GET /api/orders`. There is no member order-detail page/API and no tracking page/API. Admin order details exist at `/admin/orders/[orderId]`.
- **What is unclear:** The brief says to complete a tracking page if one exists and to ask for approval if it does not. The customer-facing page does not exist.
- **Options:** (A) Add a member-only order detail/tracking view linked from `/account`; (B) add a separate `/track-order` lookup flow; (C) approve both flows.
- **Recommendation:** A, reusing authenticated order ownership and the existing order records; this fulfills member tracking without adding public lookup credentials.
- **Reason:** There is no guest checkout, so a member-only view is the smallest fit for the current account model. A public lookup flow would need a separate identity/verification decision.

## NQ-002 — Delivery status path

- **Related feature:** Admin order status management and customer tracking.
- **Existing implementation:** `src/lib/order/admin-order-status.service.ts` currently permits `PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED` and `PENDING → CANCELLED`. Delivery requires a shipment record.
- **What is unclear:** The required statuses include `SHIPPED`, but the desired path after confirmation is not explicit: whether shipping is mandatory or whether admins may deliver directly after confirmation.
- **Options:** (A) Require `PROCESSING → CONFIRMED → SHIPPED → DELIVERED`; (B) allow `CONFIRMED → DELIVERED` and optionally use `SHIPPED`; (C) another defined transition graph.
- **Recommendation:** B, retaining the shipment record when shipping is used while allowing a direct delivery update for local delivery.
- **Reason:** It supports both shipment progress and delivery workflows while preserving all requested statuses; please confirm whether local delivery is a real business path.

## NQ-003 — Coupon eligibility and checkout calculation

- **Related feature:** Coupon application and order creation.
- **Existing implementation:** Coupons support GLOBAL, CATEGORY, and PRODUCT scopes, percentage/fixed discounts, minimum subtotal, maximum percentage discount, active dates, global usage limit, and per-customer limit. The cart coupon endpoint validates a code; order creation revalidates and reserves usage transactionally.
- **What is unclear:** The business rules do not say whether the minimum purchase applies to the whole cart or eligible-item subtotal, whether fixed discounts are capped at the eligible subtotal, or whether coupon stacking is ever allowed. The current code applies one coupon and bases scope eligibility on eligible line subtotals.
- **Options:** (A) One coupon per order; minimum and discount apply to eligible subtotal; fixed discount is capped at eligible subtotal; (B) one coupon per order; minimum applies to whole cart, discount applies to eligible items; (C) define different rules.
- **Recommendation:** A, with one coupon per order and discount never exceeding eligible merchandise value.
- **Reason:** It prevents discounts from exceeding qualifying products and matches the existing eligible-item allocation approach.

## NQ-004 — Order status history visibility

- **Related feature:** Member tracking and status history.
- **Existing implementation:** Admin changes are written to `admin_logs`; there is no dedicated order status-history collection or member-facing status event API. The Order schema stores the current status and lifecycle timestamps.
- **What is unclear:** The brief asks to show status update history “if implemented” and says to record history where supported or approved. It does not specify whether a timeline is required now.
- **Options:** (A) Show current status and lifecycle timestamps only; (B) expose relevant existing admin log events as a timeline; (C) add a dedicated order status-history model/collection.
- **Recommendation:** A for the first order workflow phase; decide separately before schema changes.
- **Reason:** It avoids exposing general admin audit records to members and avoids a schema change without approval.

## NQ-005 — SSLCOMMERZ payment and order confirmation

- **Related feature:** Online payment and order lifecycle.
- **Existing implementation:** The cart UI disables online payment as “Coming Soon”, but SSLCOMMERZ session/callback/IPN APIs exist. `finalizeSslCommerzPayment()` marks payment `PAID` and order `CONFIRMED` after server verification. The member order POST and admin order APIs otherwise use the current order workflow.
- **What is unclear:** The brief requires that successful online payment not automatically mean admin confirmation, while also saying not to change existing payment business rules without approval. The current finalizer does automatically confirm.
- **Options:** (A) Keep current payment finalization behavior; (B) mark payment paid while leaving order in the admin-review state; (C) defer online payment until the order lifecycle phase is approved.
- **Recommendation:** B to comply with the stated separation of payment and order status, subject to explicit approval because it changes current payment behavior.
- **Reason:** A successful transaction can be recorded independently while confirmation remains an admin action as required.

## NQ-006 — Order status for new orders

- **Related feature:** Order placement and admin confirmation.
- **Existing implementation:** `createOrder()` currently persists `status: "PENDING"`; admin confirmation only permits unpaid COD orders in `PENDING`. The lifecycle plan also documents this current behavior.
- **What is unclear:** The audit brief explicitly requires initial `PROCESSING` and then admin confirmation to `CONFIRMED`, which conflicts with the existing workflow. Confirm the approved target for implementation and treatment of existing `PENDING` orders.
- **Options:** (A) New orders start `PROCESSING`; admin confirms to `CONFIRMED`; retain support for legacy `PENDING` orders; (B) keep current `PENDING` workflow; (C) another transition plan.
- **Recommendation:** A, consistent with the requested order workflow, with legacy `PENDING` handling retained until existing records are addressed.
- **Reason:** It matches the explicit business requirement without making existing order records unreadable.

## NQ-007 — Existing planning questions

- **Related feature:** Checkout/payment decisions captured in `ORDER_LIFECYCLE_PLAN.md` and prior audit notes.
- **Existing implementation:** `ORDER_LIFECYCLE_PLAN.md` contains six unanswered questions covering MFS vs SSLCOMMERZ flow, guest tracking, inventory timing, admin order UI, email, and guest contact fields. Existing `antigravity-questions/` files also contain unanswered testing, sales-reporting, role UI, image deletion, and rate-limit questions.
- **What is unclear:** No answers were found in the root or legacy question folders; the new brief supersedes some prior assumptions (for example guest checkout and manual MFS are not approved features).
- **Options:** (A) Answer only questions needed for the first implementation phase; (B) answer all still-relevant earlier questions before phase planning; (C) retire questions explicitly superseded by the new brief and answer only remaining ambiguities.
- **Recommendation:** C.
- **Reason:** This preserves unanswered decisions without turning ideas in older planning files into implementation authorization.

## NQ-008 — Role of PROCESSING in the approved order workflow

- **Related feature:** Order status transitions and member tracking.
- **Existing implementation:** The current status graph uses `PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED`. Your answer sets new COD orders to `PENDING`, confirms them to `CONFIRMED`, and describes the normal delivery path as `CONFIRMED → SHIPPED → DELIVERED`, with direct delivery allowed.
- **What is unclear:** `PROCESSING` remains one of the required statuses in the original audit brief, but the approved new-order workflow does not use it. Its allowed transitions and whether it is legacy-only are not specified.
- **Options:** (A) Keep `PROCESSING` readable for existing records only; new orders use the answered `PENDING`/`CONFIRMED` workflow. (B) Add a defined `CONFIRMED → PROCESSING` step before shipment/delivery. (C) Use another explicit transition graph.
- **Recommendation:** A, until a business workflow for `PROCESSING` is defined.
- **Reason:** It follows your specific answer for new COD orders and avoids introducing an extra state transition by assumption.

## NQ-009 — Approval for the exact order-history schema proposal

- **Related feature:** Member status-history timeline and contract consistency.
- **Existing implementation:** Order status changes are logged to `admin_logs`, but there is no dedicated customer-safe history collection. `Order.paymentMethod` is written in MongoDB but is missing from `src/prisma/contract.prisma`.
- **What is unclear:** Your NQ-004 answer approves a dedicated timeline in principle but requires approval after seeing the exact schema/model change. No schema update is authorized yet.
- **Proposed exact change:** Add `OrderStatusHistory`, mapped to `order_status_history`, with `_id: ObjectId`, `orderId: ObjectId`, `previousStatus: String?` (null for the initial order event), `status: String`, `changedAt: DateTime`, `changedBy: ObjectId?` (null for a system event), and `source: String` whose proposed values are `ORDER_PLACED`, `ADMIN_STATUS_CHANGE`, and `SSLCOMMERZ_PAYMENT`; add an index on `[orderId, changedAt]`. Add `paymentMethod: String` to the existing `Order` model in `src/prisma/contract.prisma` to match the already-persisted field. Emit/update the corresponding generated contract artifacts only after approval. No existing order records would be migrated or rewritten.
- **Options:** (A) Approve this exact contract proposal; (B) approve the history model but defer the `paymentMethod` contract correction; (C) request changes to either proposal.
- **Recommendation:** B, then approve the contract correction separately if desired.
- **Reason:** It separates the new history capability from a contract mismatch fix and makes each schema-level change independently reviewable. Approval is required before either is applied.

## NQ-010 — Functional verification environment

- **Related feature:** Database-backed Admin, Member, checkout, coupon, and payment verification.
- **Existing implementation:** The project has no test command or test framework in `package.json`; it has a configured `.env.local` and local development server script. No database/browser end-to-end verification was performed in the initial audit.
- **What is unclear:** Full workflow tests can create or modify users, products, orders, coupons, payments, and stock. The safe database target and whether browser checks are expected have not been specified.
- **Options:** (A) Use a dedicated test MongoDB database and perform API plus browser checks; (B) use the currently configured database only after explicit confirmation and test-data cleanup approval; (C) limit verification to build, lint, and non-mutating checks.
- **Recommendation:** A, with browser checks for the approved workflows.
- **Reason:** End-to-end flows require persisted records; an isolated database avoids changing business data.

## NQ-011 — Rate-limit coverage and Redis failure policy

- **Related feature:** Authentication, storefront abuse protection, order creation, and coupon application.
- **Existing implementation:** Explicit Upstash rate limits exist on login, registration, refresh, orders, coupon application, and image upload. Public catalog/search and several other endpoints do not show equivalent endpoint-level limits.
- **What is unclear:** The legacy security audit questions on the exact additional endpoint set and behavior when Redis is unavailable remain unanswered. Adding limits or changing fail-open/fail-closed behavior can affect customer access.
- **Options:** (A) Keep current limits and verify them only; (B) add limits to public search/catalog and selected cart/wishlist endpoints, fail closed in production and allow local-development bypass; (C) fail closed in all environments and define a broader endpoint list.
- **Recommendation:** B, with final route list reviewed before implementation.
- **Reason:** It protects high-volume public endpoints while retaining workable local development behavior.

## NQ-012 — Upload ingress limit and image-folder policy

- **Related feature:** Admin image upload security and Cloudinary lifecycle.
- **Existing implementation:** The upload route checks a request content-length limit and the Cloudinary service checks file size/type. Form data may be buffered before file-size validation when the content-length header is missing. The existing image service uses the product folder.
- **What is unclear:** A reverse-proxy/platform ingress limit depends on the deployment platform, which is not identified. The folder policy for banner/brand images is also unanswered in the older security audit.
- **Options:** (A) Keep the current folder and enforce request limits only in the application; (B) add platform ingress limits once deployment target is specified and use separate folders for banners/brands; (C) another deployment-specific policy.
- **Recommendation:** B for production after the deployment target is known; preserve current behavior until then.
- **Reason:** Application buffering limits and Cloudinary folder changes should match actual hosting and asset-retention policies.

## NQ-013 — Sales reporting treatment of COD orders

- **Related feature:** Admin dashboard totals and sales reports.
- **Existing implementation:** Dashboard and sales reports include orders with `paymentStatus === "PAID"` and exclude cancelled orders. The current order-status service marks COD payments paid when the order is delivered.
- **What is unclear:** The older audit question asking whether this definition is the intended business metric remains unanswered. Changes could alter reported revenue and order totals.
- **Options:** (A) Keep the current paid-only rule, with delivered COD orders counted after their payment status becomes PAID; (B) count delivered COD orders regardless of payment status; (C) use a different reporting definition.
- **Recommendation:** A, matching the current implementation and payment-status separation.
- **Reason:** It avoids counting unpaid COD orders as revenue and does not change the established reporting calculation without approval.

## NQ-014 — Who may cancel an order, and when

- **Related feature:** Admin/Owner order management, payment handling, and inventory release.
- **Existing implementation:** Admin cancellation currently applies only to unpaid COD orders in `PENDING` and transactionally releases reserved stock and coupon usage. There is no member cancellation API. Online payment finalization may make an order `PAID`/`CONFIRMED`; no refund workflow is exposed in the reviewed admin order UI/API.
- **What is unclear:** `CANCELLED` is a required order status, but the approved answers define confirmation and delivery transitions, not whether ADMIN/OWNER can cancel confirmed/shipped/delivered orders or how paid online orders are refunded. Adding member cancellation would also be a new permission/feature.
- **Options:** (A) Keep cancellation to unpaid `PENDING` COD orders by ADMIN/OWNER; no member cancellation and no paid-order cancellation until a refund workflow is approved. (B) Allow ADMIN/OWNER to cancel confirmed/shipped orders, with a separately approved refund procedure for paid orders. (C) Allow members to cancel their own orders under defined status/payment rules.
- **Recommendation:** A for the first workflow phase; retain the existing guarded cancellation scope and do not imply that changing status refunds a payment.
- **Reason:** This avoids releasing stock or marking a paid order cancelled without a defined refund, and does not grant a customer action not yet approved.

## NQ-015 — How to record the SSLCOMMERZ payment method

- **Related feature:** Online checkout and payment records.
- **Existing implementation:** Order validation accepts `COD`, `BKASH`, `NAGAD`, and `ROCKET`; the cart's online option is a disabled generic SSLCOMMERZ option. `createOrder()` stores the selected value as `paymentMethod` and uses `SSLCOMMERZ` as the provider for non-COD payments. The gateway session itself is generic and sends the customer to the SSLCOMMERZ-hosted page to select a payment channel.
- **What is unclear:** The approved answer settles the outcome after verified SSLCOMMERZ success, but not what value to store before the gateway chooses a card/wallet channel or how the actual channel is recorded afterward. Choosing `BKASH` by default would misstate a card or other-channel payment.
- **Options:** (A) Store a generic `ONLINE` payment method with provider `SSLCOMMERZ`; keep the actual gateway channel as provider response metadata only if safely available. (B) Require the customer to select a supported channel before redirect and store that channel; restrict the gateway options to the selected channel if the provider supports it. (C) Keep online checkout disabled until a precise representation is approved.
- **Recommendation:** A, unless the order/payment screens need the specific channel as a required field; then choose B and approve the exact data field first.
- **Reason:** The existing integration redirects to a generic provider checkout, so a generic method does not falsely claim the customer selected a channel before payment.
