
import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection } from "@/lib/database";
import { CouponError } from "./coupon.service";
import { calculateStackedCouponDiscounts } from "./coupon-discount-engine";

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
    variantId?: ObjectId | null;
    quantity: number;
    unitPriceMinor: number;
};

type ProductDocument = Document & {
    _id: ObjectId;
    name: string;
    categoryId: ObjectId;
    status: string;
    currency: string;
    basePriceMinor: number;
};

type VariantDocument = Document & {
    _id: ObjectId;
    productId: ObjectId;
    priceMinor: number;
    isActive: boolean;
};

type CouponCartItemInput = { productId: string; variantId?: string | null; quantity: number };

type CouponUsageDocument = Document & {
    couponId: ObjectId;
    userId: ObjectId;
};

export async function applyCoupon(
    userId: string | null,
    code: string,
    guestItems?: CouponCartItemInput[],
) {
    return applyCoupons(userId, [code], guestItems);
}

export async function applyCoupons(
    userId: string | null,
    codes: string[],
    guestItems?: CouponCartItemInput[],
    allowPartial = false,
) {
    if (userId !== null && !ObjectId.isValid(userId)) {
        throw new CouponError("Invalid user ID");
    }

    const userObjectId = userId ? new ObjectId(userId) : null;
    const normalizedCodes = codes.map((code) => code.trim().toUpperCase()).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
    if (!normalizedCodes.length || normalizedCodes.some((code) => !code) || new Set(normalizedCodes).size !== normalizedCodes.length) {
        throw new CouponError("Coupon code is required");
    }

    const now = new Date();

    const coupons =
        await getCollection<CouponDocument>("coupons");

    const foundCoupons = await coupons.find({ code: { $in: normalizedCodes } }).toArray();
    const couponMap = new Map(foundCoupons.map((coupon) => [coupon.code.toUpperCase(), coupon]));
    const unavailable: string[] = [];
    const candidates: CouponDocument[] = [];
    for (const code of normalizedCodes) {
        const coupon = couponMap.get(code);
        if (coupon && (
            !(coupon.startsAt instanceof Date) || !(coupon.expiresAt instanceof Date)
            || !Number.isFinite(coupon.startsAt.getTime()) || !Number.isFinite(coupon.expiresAt.getTime())
            || coupon.expiresAt <= coupon.startsAt
            || !Number.isSafeInteger(coupon.discountValue) || coupon.discountValue <= 0
            || !Number.isSafeInteger(coupon.minimumOrderMinor) || coupon.minimumOrderMinor < 0
            || !Number.isSafeInteger(coupon.usedCount) || coupon.usedCount < 0
            || !Number.isSafeInteger(coupon.perUserLimit) || coupon.perUserLimit <= 0
            || (coupon.usageLimit != null && (!Number.isSafeInteger(coupon.usageLimit) || coupon.usageLimit <= 0))
            || (coupon.discountType === "PERCENTAGE" && coupon.discountValue > 100)
            || (coupon.discountType === "FIXED" && coupon.maximumDiscountMinor != null)
            || (coupon.discountType === "PERCENTAGE" && coupon.maximumDiscountMinor != null && (!Number.isSafeInteger(coupon.maximumDiscountMinor) || coupon.maximumDiscountMinor <= 0))
        )) throw new CouponError(`Invalid coupon configuration for ${code}`, 500);
        if (!coupon || !coupon.isActive || now < coupon.startsAt || now >= coupon.expiresAt
            || (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit)) {
            if (allowPartial) unavailable.push(code);
            else throw new CouponError(!coupon ? `Coupon ${code} not found` : `Coupon ${code} is unavailable`, !coupon ? 404 : 400);
        } else candidates.push(coupon);
    }
    if (!candidates.length) throw new CouponError("No selected coupons are currently available");

    let cartItems: CartItemDocument[];
    if (userObjectId) {
        const carts = await getCollection<CartDocument>("carts");
        const cart = await carts.findOne({ userId: userObjectId });
        if (!cart) throw new CouponError("Cart is empty");
        const cartItemsCollection = await getCollection<CartItemDocument>("cart_items");
        cartItems = await cartItemsCollection.find({ cartId: cart._id }).toArray();
    } else {
        if (!guestItems?.length) throw new CouponError("Cart is empty");
        const productObjectIds = [...new Set(guestItems.map((item) => item.productId))].map((id) => new ObjectId(id));
        const productsCollection = await getCollection<ProductDocument>("products");
        const currentProducts = await productsCollection.find({ _id: { $in: productObjectIds }, status: "PUBLISHED", currency: "BDT" }).toArray();
        const productMap = new Map(currentProducts.map((product) => [product._id.toString(), product]));
        const variantObjectIds = [...new Set(guestItems.flatMap((item) => item.variantId ? [item.variantId] : []))].map((id) => new ObjectId(id));
        const variantsCollection = await getCollection<VariantDocument>("product_variants");
        const variants = variantObjectIds.length ? await variantsCollection.find({ _id: { $in: variantObjectIds }, isActive: true }).toArray() : [];
        const variantMap = new Map(variants.map((variant) => [variant._id.toString(), variant]));
        cartItems = guestItems.map((item) => {
            const product = productMap.get(item.productId);
            const variant = item.variantId ? variantMap.get(item.variantId) : null;
            if (!product || (item.variantId && (!variant || !variant.productId.equals(product._id)))) {
                throw new CouponError("A product in your cart is unavailable");
            }
            return {
                _id: new ObjectId(), cartId: new ObjectId(), productId: product._id,
                variantId: variant?._id ?? null,
                quantity: item.quantity,
                unitPriceMinor: variant?.priceMinor ?? product.basePriceMinor,
            } as CartItemDocument;
        });
    }

    if (cartItems.length === 0) {
        throw new CouponError("Cart is empty");
    }

    let cartSubtotalMinor = 0;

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
            currency: "BDT",
        })
        .toArray();

    const productMap = new Map(
        products.map((product) => [
            product._id.toString(),
            product,
        ])
    );

    const variantIds = [...new Map(cartItems.flatMap((item) => item.variantId ? [[item.variantId.toString(), item.variantId] as const] : [])).values()];
    const variantsCollection = await getCollection<VariantDocument>("product_variants");
    const variants = variantIds.length ? await variantsCollection.find({ _id: { $in: variantIds }, isActive: true }).toArray() : [];
    const variantMap = new Map(variants.map((variant) => [variant._id.toString(), variant]));
    for (const item of cartItems) {
        const product = productMap.get(item.productId.toString());
        if (!product) throw new CouponError("A product in your cart is unavailable");
        if (item.variantId) {
            const variant = variantMap.get(item.variantId.toString());
            if (!variant || !variant.productId.equals(product._id)) throw new CouponError("A product option in your cart is unavailable");
            item.unitPriceMinor = variant.priceMinor;
        } else {
            item.unitPriceMinor = product.basePriceMinor;
        }
        if (!Number.isSafeInteger(item.unitPriceMinor) || item.unitPriceMinor < 0) throw new CouponError("Invalid cart item price");
    }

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

    }

    if (!Number.isSafeInteger(cartSubtotalMinor)) {
        throw new CouponError("Cart total is too large");
    }

    const usages =
        await getCollection<CouponUsageDocument>(
            "coupon_usages"
        );

    const checked: CouponDocument[] = [];
    for (const coupon of candidates) {
        if (userObjectId) {
            const userUsageCount = await usages.countDocuments({ couponId: coupon._id, userId: userObjectId });
            if (userUsageCount >= coupon.perUserLimit) {
                if (allowPartial) { unavailable.push(coupon.code); continue; }
                throw new CouponError(`You have reached this coupon's usage limit: ${coupon.code}`);
            }
        }
        const eligibleSubtotal = cartItems.reduce((sum, item) => {
            const product = productMap.get(item.productId.toString());
            const matches = coupon.scope === "GLOBAL"
                || (coupon.scope === "CATEGORY" && !!product && !!coupon.categoryId && product.categoryId.equals(coupon.categoryId))
                || (coupon.scope === "PRODUCT" && coupon.productIds?.some((id) => id.equals(item.productId)));
            return matches ? sum + item.unitPriceMinor * item.quantity : sum;
        }, 0);
        if (eligibleSubtotal <= 0 || eligibleSubtotal < coupon.minimumOrderMinor) {
            if (allowPartial) { unavailable.push(coupon.code); continue; }
            throw new CouponError(eligibleSubtotal <= 0 ? `No eligible products for ${coupon.code}` : `Minimum eligible order amount not reached for ${coupon.code}`);
        }
        checked.push(coupon);
    }
    if (!checked.length) throw new CouponError("No selected coupons match the cart or meet their minimum spend");
    const calculation = calculateStackedCouponDiscounts(
        cartItems.map((item, index) => {
            const product = productMap.get(item.productId.toString());
            if (!product) throw new CouponError("A product in your cart is unavailable");
            return { id: `${item.productId.toString()}:${item._id.toString()}:${index}`, name: product.name, productId: item.productId, categoryId: product.categoryId, lineSubtotalMinor: item.unitPriceMinor * item.quantity };
        }),
        checked,
    );
    const eligibleByCode = new Map(calculation.coupons.map((item) => [item.code, item.eligibleSubtotalMinor]));
    const discountMinor = calculation.totalDiscountMinor;

    return {
        coupons: checked.map((coupon) => ({
            id: coupon._id.toString(), code: coupon.code, description: coupon.description ?? null,
            scope: coupon.scope, categoryId: coupon.categoryId?.toString() ?? null,
            discountType: coupon.discountType, discountValue: coupon.discountValue,
            minimumOrderMinor: coupon.minimumOrderMinor, maximumDiscountMinor: coupon.maximumDiscountMinor ?? null,
            eligibleSubtotalMinor: eligibleByCode.get(coupon.code) ?? 0,
        })),
        currency: "BDT",
        cartSubtotalMinor,
        discountMinor,
        totalDiscountMinor: discountMinor,
        couponDiscountBreakdown: calculation.coupons,
        itemDiscountBreakdown: calculation.items.map((item) => ({ itemId: item.id, productId: item.productId.toString(), categoryId: item.categoryId.toString(), productName: item.name, lineSubtotalMinor: item.lineSubtotalMinor, discountMinor: item.discountMinor, lineTotalMinor: item.lineTotalMinor, couponDiscounts: item.couponDiscounts })),
        payableSubtotalMinor:
            calculation.finalSubtotalMinor,
        skippedCodes: unavailable,
    };
}


