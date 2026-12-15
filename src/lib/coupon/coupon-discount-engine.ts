export type CouponDiscountRule = {
  code: string;
  scope: "GLOBAL" | "CATEGORY" | "PRODUCT";
  categoryId?: { toString(): string } | null;
  productIds?: { toString(): string }[];
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  minimumOrderMinor: number;
  maximumDiscountMinor?: number | null;
};

export type CouponDiscountLine = {
  id: string;
  name?: string;
  productId: { toString(): string };
  categoryId: { toString(): string };
  lineSubtotalMinor: number;
};

export class CouponDiscountError extends Error {}

export function calculateStackedCouponDiscounts<T extends CouponDiscountLine>(
  inputLines: T[],
  inputCoupons: CouponDiscountRule[],
) {
  const lines = inputLines.map((line) => ({ ...line, discountMinor: 0, couponDiscounts: [] as { code: string; discountMinor: number }[] }));
  const couponBreakdown: { code: string; eligibleSubtotalMinor: number; discountMinor: number; itemDiscounts: { itemId: string; discountMinor: number }[] }[] = [];
  const coupons = [...inputCoupons].sort((a, b) => a.code < b.code ? -1 : a.code > b.code ? 1 : 0);

  for (const coupon of coupons) {
    const matching = lines.filter((line) => coupon.scope === "GLOBAL"
      || (coupon.scope === "CATEGORY" && coupon.categoryId?.toString() === line.categoryId.toString())
      || (coupon.scope === "PRODUCT" && coupon.productIds?.some((id) => id.toString() === line.productId.toString())));
    // Minimum spend uses each coupon's eligible pre-discount subtotal. The actual discount uses the remaining line value after earlier coupons.
    const originalEligibleSubtotal = matching.reduce((sum, line) => sum + line.lineSubtotalMinor, 0);
    if (originalEligibleSubtotal <= 0) throw new CouponDiscountError(`Coupon ${coupon.code} does not match any cart items`);
    if (originalEligibleSubtotal < coupon.minimumOrderMinor) throw new CouponDiscountError(`Minimum eligible order amount not reached for ${coupon.code}`);

    const capacities = matching.map((line) => ({ line, capacity: line.lineSubtotalMinor - line.discountMinor })).filter(({ capacity }) => capacity > 0);
    const remainingEligibleSubtotal = capacities.reduce((sum, item) => sum + item.capacity, 0);
    if (remainingEligibleSubtotal <= 0) throw new CouponDiscountError(`No discountable value remains for ${coupon.code}`);
    if (!Number.isSafeInteger(coupon.discountValue) || coupon.discountValue <= 0) throw new CouponDiscountError(`Invalid discount configuration for ${coupon.code}`);

    let discountMinor: number;
    if (coupon.discountType === "PERCENTAGE") {
      if (coupon.discountValue > 100) throw new CouponDiscountError(`Invalid percentage for ${coupon.code}`);
      discountMinor = Number(BigInt(remainingEligibleSubtotal) * BigInt(coupon.discountValue) / BigInt(100));
      if (coupon.maximumDiscountMinor != null) {
        if (!Number.isSafeInteger(coupon.maximumDiscountMinor) || coupon.maximumDiscountMinor <= 0) throw new CouponDiscountError(`Invalid maximum discount for ${coupon.code}`);
        discountMinor = Math.min(discountMinor, coupon.maximumDiscountMinor);
      }
    } else if (coupon.discountType === "FIXED") {
      if (coupon.maximumDiscountMinor != null) throw new CouponDiscountError(`Invalid fixed discount configuration for ${coupon.code}`);
      discountMinor = coupon.discountValue;
    } else {
      throw new CouponDiscountError(`Invalid discount type for ${coupon.code}`);
    }
    discountMinor = Math.min(discountMinor, remainingEligibleSubtotal);
    if (!Number.isSafeInteger(discountMinor) || discountMinor <= 0) throw new CouponDiscountError(`Coupon ${coupon.code} does not provide a valid discount`);

    const ordered = [...capacities].sort((a, b) => a.line.id < b.line.id ? -1 : a.line.id > b.line.id ? 1 : 0);
    let allocated = 0;
    const couponShares = new Map<string, number>();
    for (const item of ordered) {
      const share = Number(BigInt(discountMinor) * BigInt(item.capacity) / BigInt(remainingEligibleSubtotal));
      item.line.discountMinor += share;
      item.line.couponDiscounts.push({ code: coupon.code, discountMinor: share });
      couponShares.set(item.line.id, share);
      allocated += share;
    }
    let remainder = discountMinor - allocated;
    for (const item of ordered) {
      if (!remainder) break;
      const current = item.line.couponDiscounts[item.line.couponDiscounts.length - 1];
      const extra = Math.min(item.capacity - current.discountMinor, remainder);
      item.line.discountMinor += extra;
      current.discountMinor += extra;
      couponShares.set(item.line.id, (couponShares.get(item.line.id) ?? 0) + extra);
      remainder -= extra;
    }
    if (remainder) throw new CouponDiscountError(`Could not allocate discount for ${coupon.code}`);
    couponBreakdown.push({
      code: coupon.code,
      eligibleSubtotalMinor: originalEligibleSubtotal,
      discountMinor,
      itemDiscounts: ordered.map(({ line }) => ({ itemId: line.id, productId: line.productId.toString(), categoryId: line.categoryId.toString(), productName: line.name ?? null, discountMinor: couponShares.get(line.id) ?? 0 })).filter((item) => item.discountMinor > 0),
    });
  }

  const subtotalMinor = lines.reduce((sum, line) => sum + line.lineSubtotalMinor, 0);
  const totalDiscountMinor = lines.reduce((sum, line) => sum + line.discountMinor, 0);
  if (totalDiscountMinor > subtotalMinor || lines.some((line) => line.discountMinor > line.lineSubtotalMinor)) throw new CouponDiscountError("Coupon discount exceeds cart subtotal");
  return {
    items: lines.map((line) => ({ ...line, lineTotalMinor: line.lineSubtotalMinor - line.discountMinor })),
    coupons: couponBreakdown,
    totalDiscountMinor,
    finalSubtotalMinor: subtotalMinor - totalDiscountMinor,
  };
}
