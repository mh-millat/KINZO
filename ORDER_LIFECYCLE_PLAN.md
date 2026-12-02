# KINZO — Order Lifecycle & Payment Management Plan

> **Status:** Planning & Approval Phase Only (No application code or schema files have been modified.)

---

## 1. Current Codebase Audit

### 1.1 Database Schema (`src/prisma/contract.prisma` & MongoDB Collections)
This project uses **Prisma 8** (`@prisma/orm-mongo` + `mongodb` driver via `getCollection` and `runMongoTransaction`), with the data contract defined in `src/prisma/contract.prisma` (emitted via `npm run contract:emit`).

- **`Order` (`orders`)**:
  - Fields: `id`, `orderNumber` (unique), `userId` (`ObjectId`, **currently required**), `status`, `paymentStatus`, `subtotalMinor`, `discountMinor`, `shippingChargeMinor`, `deliveryZoneId?`, `deliveryZoneNameSnapshot?`, `taxMinor`, `totalMinor`, `currency`, `couponCode?`, `shippingAddressSnapshot`, `billingAddressSnapshot?`, `customerNote?`, `adminNote?`, `placedAt`, `deliveredAt?`, `cancelledAt?`, `createdAt`, `updatedAt`.
  - **Gap:** `paymentMethod` is written to MongoDB in `order.service.ts`, but is not yet declared in `contract.prisma` `Order`. Also missing fields for guest tracking/contact (e.g., `guestEmail?`, `guestPhone?`, `trackingTokenHash?`) and manual MFS payment details (or stored on `Payment`).
- **`OrderItem` (`order_items`)**:
  - Fields: `id`, `orderId`, `productId`, `variantId?`, `productNameSnapshot`, `skuSnapshot?`, `imageSnapshot?`, `quantity`, `unitPriceMinor`, `discountMinor`, `lineTotalMinor`, `createdAt`.
- **`Payment` (`payments`)**:
  - Fields: `id`, `orderId`, `userId` (`ObjectId`, **currently required**), `provider`, `paymentMethod`, `transactionId?`, `amountMinor`, `currency`, `status`, `providerReference?`, `paidAt?`, `failureReason?`, `createdAt`, `updatedAt`.
  - **Gap:** No dedicated `senderPhone` / `verifiedBy` / `verifiedAt` fields for manual bKash/Nagad/Rocket verification (if manual MFS is chosen).
- **`Inventory` (`inventory`) & `StockMovement` (`stock_movements`)**:
  - `Inventory` tracks `availableQty`, `reservedQty`, `lowStockAlertAt`.
  - On order creation, `order.service.ts` atomically decrements `availableQty` and increments `reservedQty` (`RESERVE`), and on cancellation `admin-order-status.service.ts` reverses it (`RELEASE`).

### 1.2 Checkout & Order Creation Flow
- **Client UI (`src/components/store/cart/cart-page-client.tsx`)**:
  - **Guest Checkout Blocked:** When `isGuest` is true, checkout is hidden behind *"Sign in to complete your Cash on Delivery order"* (`/login?next=%2Fcart`). Guest cart items are stored in browser localStorage (`guest-cart.client.ts`).
  - **Payment Options UI:** Only `COD` is active; Online Payment (`SSLCOMMERZ · bKash / Nagad / Cards`) is rendered as disabled (`Coming Soon`).
- **Validation & API (`src/lib/order/order-validation.schema.ts`, `src/app/api/orders/route.ts`, `src/lib/order/order.service.ts`)**:
  - `paymentMethodSchema` already accepts `"COD" | "BKASH" | "NAGAD" | "ROCKET"`.
  - `POST /api/orders` and `GET /api/orders` require an authenticated user with role `MEMBER` or `ADMIN` (note: `OWNER` is currently excluded in `api/orders/route.ts` line 20 & 51).
  - `createOrder()` sets initial `status: "PENDING"` and `paymentStatus: "PENDING"`.
- **SSLCommerz Integration (`src/lib/payments/sslcommerz-*.service.ts`, `src/app/api/payments/sslcommerz/*`)**:
  - Existing SSLCommerz session, verification, IPN, success, fail, and cancel handlers already exist in the repo.

### 1.3 Customer / Member Order Page (`src/app/(store)/account/page.tsx`)
- `/account` is gated behind authentication and lists the signed-in user's orders from `GET /api/orders`.
- Displays `StatusBadge` using raw enum strings (`PENDING`, `PROCESSING`, `CONFIRMED`, `SHIPPED`, `DELIVERED`, `CANCELLED`).
- **Missing:**
  - No customer **"Cancel Order"** button or cancellation API endpoint (`POST /api/orders/[orderId]/cancel` or `PATCH`).
  - No friendly status text (`"Order is Processing"`, `"Order is Confirmed"`, `"Delivered"`).
  - No public **Guest Order Tracking & Cancellation** page/API.

### 1.4 Admin Order Management (`src/app/admin/orders/*`, `src/lib/order/admin-order-status.service.ts`)
- **Status Machine Conflict:** `admin-order-status.service.ts` currently enforces:
  - `PENDING -> CONFIRMED / CANCELLED`
  - `CONFIRMED -> PROCESSING`
  - `PROCESSING -> SHIPPED`
  - `SHIPPED -> DELIVERED`
  This conflicts with the target lifecycle where new orders start as **`PROCESSING`**, admin confirms them to **`CONFIRMED`**, and then marks them **`DELIVERED`** (or `SHIPPED -> DELIVERED`).
- **Payment Restriction Conflict:** `admin-order-status.service.ts` currently blocks manual `CONFIRMED` unless `order.paymentMethod === "COD"`.

### 1.5 Email Setup (Brevo)
- **Not Present:** A full search across `src/` found no Brevo, SMTP, Nodemailer, or Resend integration yet.

### 1.6 Key Edge Cases & Conflicts Identified
1. **Guest Checkout vs. Required `userId`:** `Order`, `Payment`, and `CouponUsage` currently require `userId: ObjectId`. Supporting true Guest Checkout requires making `userId` nullable (`ObjectId?`) or linking guest orders by `guestPhone`/`guestEmail` + a secure tracking lookup/token, and allowing `POST /api/orders` to read guest cart items from the request body when unauthenticated (while validating prices/stock server-side against MongoDB).
2. **State Machine Alignment:** Existing `PENDING` orders in MongoDB (if any) must remain readable/handleable if we switch new orders to start at `PROCESSING`, and `transitions` in `admin-order-status.service.ts` must allow `PROCESSING -> CONFIRMED` (and customer-side `PROCESSING -> CANCELLED`).
3. **Stock & Coupon Release on Customer Cancellation:** When a customer cancels a `PROCESSING` order, both reserved inventory (`reservedQty -> availableQty`) and any `couponUsages` / `coupons.usedCount` must be atomically released in a MongoDB transaction.
4. **Admin Cancellation Race Condition:** If a customer cancels an order right before an admin clicks "Confirm Order", the transaction must verify `status === "PROCESSING"` atomically so a cancelled order can never be confirmed.

---

## 2. Proposed Changes Overview (Pending Your Approval)

Once you confirm the questions in Section 3, the implementation will cover:

- **Schema & Validation:**
  - `src/prisma/contract.prisma` (update `Order` and `Payment` for `paymentMethod`, nullable `userId` for guest orders, optional MFS fields `senderPhone`/`transactionId`, and `confirmedAt`).
  - `src/lib/order/order-validation.schema.ts` & `src/lib/order/admin-order-validation.schema.ts` (support guest checkout payload, MFS fields if manual, customer cancel schema, and updated `PROCESSING -> CONFIRMED -> DELIVERED` transitions).
- **Order & Payment Backend Services:**
  - `src/lib/order/order.service.ts` (initial status `PROCESSING`, guest order creation using validated server prices/stock, optional MFS details).
  - `src/lib/order/customer-order-cancel.service.ts` (new atomic service allowing customer/guest cancellation only while `status === "PROCESSING"`, releasing reserved stock and coupon usage).
  - `src/lib/order/admin-order-status.service.ts` (allow `PROCESSING -> CONFIRMED -> DELIVERED`, MFS payment verification/mark-paid, and `OWNER`/`ADMIN` access).
  - `src/lib/email/brevo.service.ts` (if Brevo emails are enabled).
- **API Routes:**
  - `src/app/api/orders/route.ts` (support Guest Checkout + `OWNER` role alongside `MEMBER`/`ADMIN`).
  - `src/app/api/orders/[orderId]/cancel/route.ts` (authenticated customer cancellation).
  - `src/app/api/orders/track/route.ts` (guest order lookup & cancellation verification).
- **Frontend UI:**
  - `src/components/store/cart/cart-page-client.tsx` (enable Guest Checkout form + `COD`, `bKash`, `Nagad`, `Rocket` payment selector).
  - `src/app/(store)/account/page.tsx` (display `"Order is Processing"`, `"Order is Confirmed"`, `"Delivered"`, and `"Cancel Order"` button while `PROCESSING`).
  - `src/app/(store)/track-order/page.tsx` (guest order tracking + cancellation page).
  - `src/app/admin/orders/page.tsx` & `src/app/admin/orders/[orderId]/page.tsx` (tabs/badges, MFS TrxID verification, `"Confirm Order"` and `"Mark Delivered"` actions).

---

## 3. Questions for User Approval

Please mark your choice with `[x]` under each question.

### Q1. bKash / Nagad / Rocket Payment Flow
How should **bKash**, **Nagad**, and **Rocket** work at checkout?
- [ ] **Option A (Manual MFS Send Money / Payment):** Display KINZO's bKash/Nagad/Rocket number(s) at checkout and require the customer to enter their **Sender Phone Number** + **Transaction ID (`TrxID`)**. Admin verifies the `TrxID` in `/admin/orders` before clicking **"Confirm Order"**.
- [ ] **Option B (SSLCommerz Gateway):** Route bKash, Nagad, and Rocket through the existing SSLCommerz integration (`src/lib/payments/sslcommerz-*`).
- [ ] **Option C (Both):** Support manual `TrxID` entry for bKash/Nagad/Rocket now, and keep SSLCommerz ready as an optional online gateway.

*(If Option A or C, please also note your merchant/personal bKash, Nagad, Rocket numbers or whether you want them configurable in Admin Settings):*
> **Notes:**

---

### Q2. Guest Checkout Order Tracking & Cancellation
Since Guest Checkout users are not logged in, how should they view `"Order is Processing"` / `"Order is Confirmed"` / `"Delivered"` and cancel a `PROCESSING` order?
- [ ] **Option A (`Order Number + Phone Number` Lookup Page):** Add a `/track-order` page (linked in the navbar & order confirmation) where guests enter their **Order Number** and **Shipping Phone Number** to view live status and click **"Cancel Order"** while `PROCESSING`.
- [ ] **Option B (Signed Magic Tracking Link):** Return a unique signed tracking URL (`/track-order?token=...`) immediately after guest checkout (and in confirmation email if enabled) so they can bookmark or open it directly without typing anything.
- [ ] **Option C (Both):** Redirect guests to the signed tracking link right after placing an order AND allow lookup via `Order Number + Phone Number` on `/track-order`.

---

### Q3. Inventory / Stock Deduction Timing
When should product/variant stock be deducted?
- [ ] **Option A (Reserve Immediately on `PROCESSING`, Release on `CANCELLED` — *Recommended*):** Keeps the existing atomic reservation (`availableQty` decreases and `reservedQty` increases when the order is placed as `PROCESSING`). If the customer or admin cancels, stock is immediately restored (`reservedQty` -> `availableQty`). Prevents overselling during Flash Sales.
- [ ] **Option B (Deduct Only When Admin Marks `CONFIRMED`):** Stock stays unchanged while `PROCESSING` and is deducted only when the admin clicks **"Confirm Order"**. (Risk: two customers could order the last item while both are `PROCESSING`.)

---

### Q4. Admin Orders Page Visibility & Workflow
How should `PROCESSING` orders appear in `/admin/orders`?
- [ ] **Option A (Status Filter Tabs + Cancellable Warning Badge):** Show dedicated tabs (`All`, `Processing`, `Confirmed`, `Delivered`, `Cancelled`) with `Processing` orders showing a subtle badge noting *"Customer can still cancel until confirmed"*, plus quick **"Confirm Order"** and **"Mark Delivered"** buttons.
- [ ] **Option B (Single Table + Status Dropdown):** Keep the current unified table with a status filter dropdown and action buttons inside `/admin/orders/[orderId]`.
- [ ] **Option C (Include `SHIPPED` Step Optionally?):** Strictly `PROCESSING -> CONFIRMED -> DELIVERED` only, or keep `SHIPPED` as an optional intermediate step between `CONFIRMED` and `DELIVERED`?
  - [ ] Strictly `PROCESSING -> CONFIRMED -> DELIVERED`
  - [ ] Allow `PROCESSING -> CONFIRMED -> SHIPPED -> DELIVERED` (or direct `CONFIRMED -> DELIVERED`)

---

### Q5. Email Notifications (Brevo)
There is currently no email integration in the codebase. Should we add **Brevo** transactional emails?
- [ ] **Option A (Yes — Full Lifecycle Emails):** Send automated Brevo emails on **Order Placed (`Processing`)**, **Order Confirmed (`Confirmed`)**, **Order Cancelled (`Cancelled`)**, and **Order Delivered (`Delivered`)** (using `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` in `.env.local`).
- [ ] **Option B (No — Skip Email for Now):** Implement the full order lifecycle and tracking UI without email sending for now.

---

### Q6. Guest Checkout Contact Fields
For Guest Checkout in `/cart`, what contact fields should be required?
- [ ] **Option A:** Existing shipping address fields (`Full Name`, `Phone`, `Address`, `Area`, `City`, `District`) — `Email` optional (or required only if Brevo emails are enabled).
- [ ] **Option B:** Require `Email` in addition to `Phone` for all guest orders so order updates can be emailed.
