import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection } from "@/lib/database";

type CouponDoc = Document & {
  _id: ObjectId;
  code: string;
  description?: string | null;
  scope: "GLOBAL" | "CATEGORY" | "PRODUCT";
  categoryId?: ObjectId | null;
  productIds?: ObjectId[];
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  minimumOrderMinor: number;
  maximumDiscountMinor?: number | null;
  usageLimit?: number | null;
  usedCount: number;
  startsAt: Date;
  expiresAt: Date;
};

export async function getActiveCoupons() {
  const now = new Date();
  const collection = await getCollection<CouponDoc>("coupons");
  const coupons = await collection.find({
    isActive: true,
    startsAt: { $lte: now },
    expiresAt: { $gt: now },
    $or: [
      { usageLimit: null },
      { $expr: { $lt: ["$usedCount", "$usageLimit"] } },
    ],
  }, {
    projection: {
      _id: 1, code: 1, description: 1, scope: 1, categoryId: 1, productIds: 1,
      discountType: 1, discountValue: 1, minimumOrderMinor: 1,
      maximumDiscountMinor: 1, startsAt: 1, expiresAt: 1,
    },
  }).sort({ expiresAt: 1, code: 1 }).toArray();

  const productIds = [...new Set(coupons.flatMap((coupon) => (coupon.productIds ?? []).map(String)))].map((id) => new ObjectId(id));
  const categoryIds = [...new Map(coupons.flatMap((coupon) => coupon.categoryId ? [[coupon.categoryId.toString(), coupon.categoryId] as const] : [])).values()];
  const [products, categories] = await Promise.all([
    productIds.length ? getCollection<Document & { _id: ObjectId; name: string }>("products").then((items) => items.find({ _id: { $in: productIds }, status: "PUBLISHED" }, { projection: { _id: 1, name: 1 } }).toArray()) : Promise.resolve([]),
    categoryIds.length ? getCollection<Document & { _id: ObjectId; name: string; isActive: boolean }>("categories").then((items) => items.find({ _id: { $in: categoryIds }, isActive: true }, { projection: { _id: 1, name: 1 } }).toArray()) : Promise.resolve([]),
  ]);
  const productNames = new Map(products.map(({ _id, name }) => [_id.toString(), name]));
  const categoryNames = new Map(categories.map(({ _id, name }) => [_id.toString(), name]));

  return coupons.map((coupon) => {
    const eligibleProductIds = (coupon.productIds ?? []).map(String);
    const eligibleCategoryIds = coupon.categoryId ? [coupon.categoryId.toString()] : [];
    const eligibleProductNames = eligibleProductIds.map((id) => productNames.get(id)).filter((name): name is string => Boolean(name));
    const eligibleCategoryNames = eligibleCategoryIds.map((id) => categoryNames.get(id)).filter((name): name is string => Boolean(name));
    return {
      id: coupon._id.toString(),
      code: coupon.code,
      description: coupon.description ?? null,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minimumOrderMinor: coupon.minimumOrderMinor,
      maximumDiscountMinor: coupon.maximumDiscountMinor ?? null,
      startsAt: coupon.startsAt,
      expiresAt: coupon.expiresAt,
      applicableScope: coupon.scope === "GLOBAL" ? "ALL" as const : coupon.scope,
      categoryIds: eligibleCategoryIds,
      productIds: eligibleProductIds,
      categoryNames: eligibleCategoryNames,
      productNames: eligibleProductNames,
      appliesTo: coupon.scope === "GLOBAL" ? "All products" : coupon.scope === "CATEGORY" ? eligibleCategoryNames.join(", ") || "Eligible category products" : eligibleProductNames.join(", ") || "Eligible products",
      minOrderAmount: coupon.minimumOrderMinor / 100,
      minOrderAmountMinor: coupon.minimumOrderMinor,
      maxDiscountAmount: coupon.maximumDiscountMinor == null ? null : coupon.maximumDiscountMinor / 100,
      maxDiscountAmountMinor: coupon.maximumDiscountMinor ?? null,
    };
  });
}
