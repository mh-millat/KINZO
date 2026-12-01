
import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection } from "@/lib/database";
import { CouponError } from "./coupon.service";

type CouponDocument = Document & {
    _id: ObjectId;
    code: string;
    description?: string | null;
    scope: "CATEGORY" | "GLOBAL" | "PRODUCT";
    categoryId?: ObjectId | null;
    productIds?: ObjectId[];
    discountType: "PERCENTAGE" | "FIXED";
    discountValue: number;
    minimumOrderMinor: number;
    maximumDiscountMinor?: number | null;
    usageLimit?: number | null;
    usedCount: number;
    perUserLimit: number;
    startsAt: Date;
    expiresAt: Date;
    isActive: boolean;
};

type CartDocument = Document & {
    _id: ObjectId;
    userId: ObjectId;
};

type CartItemDocument = Document & {
    _id: ObjectId;
    cartId: ObjectId;
    productId: ObjectId;
    quantity: number;
    unitPriceMinor: number;
};

type ProductDocument = Document & {
    _id: ObjectId;
    categoryId: ObjectId;
    status: string;
};

type CouponUsageDocument = Document & {
    couponId: ObjectId;
    userId: ObjectId;
};

export async function applyCoupon(
    userId: string,
    code: string
) {
    if (!ObjectId.isValid(userId)) {
        throw new CouponError("Invalid user ID");
    }

    const userObjectId = new ObjectId(userId);
    const normalizedCode = code.trim().toUpperCase();

    if (!normalizedCode) {
        throw new CouponError("Coupon code is required");
    }

    const now = new Date();

    const coupons =
        await getCollection<CouponDocument>("coupons");

    const coupon = await coupons.findOne({
        code: normalizedCode,
    });

    if (!coupon) {
        throw new CouponError("Coupon not found", 404);
    }

    if (!coupon.isActive) {
        throw new CouponError("Coupon is inactive");
    }

    if (
        now < coupon.startsAt ||
        now >= coupon.expiresAt
    ) {
        throw new CouponError(
            "Coupon is not currently available"
        );
    }

    if (
        coupon.usageLimit !== null &&
        coupon.usageLimit !== undefined &&
        coupon.usedCount >= coupon.usageLimit
    ) {
        throw new CouponError(
            "Coupon usage limit reached"
        );
    }

    const carts = await getCollection<CartDocument>("carts");

    const cart = await carts.findOne({
        userId: userObjectId,
    });

    if (!cart) {
        throw new CouponError("Cart is empty");
    }

    const cartItemsCollection =
        await getCollection<CartItemDocument>("cart_items");

    const cartItems = await cartItemsCollection
        .find({ cartId: cart._id })
        .toArray();

    if (cartItems.length === 0) {
        throw new CouponError("Cart is empty");
    }

    let cartSubtotalMinor = 0;
    let eligibleSubtotalMinor = 0;

    const productIds = [
        ...new Map(
            cartItems.map((item) => [
                item.productId.toString(),
                item.productId,
            ])
        ).values(),
    ];

    const productsCollection =
        await getCollection<ProductDocument>("products");

    const products = await productsCollection
        .find({
            _id: { $in: productIds },
            status: "PUBLISHED",
        })
        .toArray();

    const productMap = new Map(
        products.map((product) => [
            product._id.toString(),
            product,
        ])
    );

    for (const item of cartItems) {
        const lineTotalMinor =
            item.unitPriceMinor * item.quantity;

        if (
            !Number.isSafeInteger(lineTotalMinor) ||
            lineTotalMinor < 0
        ) {
            throw new CouponError(
                "Invalid cart item price"
            );
        }

        cartSubtotalMinor += lineTotalMinor;

        const product = productMap.get(
            item.productId.toString()
        );

        const isEligible =
            coupon.scope === "GLOBAL" ||
            (
                coupon.scope === "CATEGORY" &&
                product &&
                coupon.categoryId &&
                product.categoryId.equals(coupon.categoryId)
            ) ||
            (
                coupon.scope === "PRODUCT" &&
                coupon.productIds?.some((id) => id.equals(item.productId))
            );

        if (isEligible) {
            eligibleSubtotalMinor += lineTotalMinor;
        }
    }

    if (
        !Number.isSafeInteger(cartSubtotalMinor) ||
        !Number.isSafeInteger(eligibleSubtotalMinor)
    ) {
        throw new CouponError("Cart total is too large");
    }

    if (eligibleSubtotalMinor <= 0) {
        throw new CouponError(
            "No eligible products in cart for this coupon"
        );
    }

    if (
        eligibleSubtotalMinor <
        coupon.minimumOrderMinor
    ) {
        throw new CouponError(
            "Minimum eligible order amount not reached"
        );
    }

    const usages =
        await getCollection<CouponUsageDocument>(
            "coupon_usages"
        );

    const userUsageCount = await usages.countDocuments({
        couponId: coupon._id,
        userId: userObjectId,
    });

    if (userUsageCount >= coupon.perUserLimit) {
        throw new CouponError(
            "You have reached this coupon's usage limit"
        );
    }

    let discountMinor: number;

    if (coupon.discountType === "PERCENTAGE") {
        discountMinor = Number((BigInt(eligibleSubtotalMinor) * BigInt(coupon.discountValue)) / BigInt(100));

        if (
            coupon.maximumDiscountMinor !== null &&
            coupon.maximumDiscountMinor !== undefined
        ) {
            discountMinor = Math.min(
                discountMinor,
                coupon.maximumDiscountMinor
            );
        }
    } else {
        discountMinor = coupon.discountValue;
    }

    discountMinor = Math.min(
        discountMinor,
        eligibleSubtotalMinor
    );

    if (
        !Number.isSafeInteger(discountMinor) ||
        discountMinor <= 0
    ) {
        throw new CouponError(
            "Coupon does not provide a valid discount"
        );
    }

    return {
        coupon: {
            id: coupon._id.toString(),
            code: coupon.code,
            description: coupon.description ?? null,
            scope: coupon.scope,
            categoryId:
                coupon.categoryId?.toString() ?? null,
            discountType: coupon.discountType,
            discountValue: coupon.discountValue,
        },
        currency: "BDT",
        cartSubtotalMinor,
        eligibleSubtotalMinor,
        discountMinor,
        payableSubtotalMinor:
            cartSubtotalMinor - discountMinor,
    };
}


