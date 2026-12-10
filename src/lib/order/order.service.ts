
import "server-only";

import { randomBytes } from "node:crypto";
import { ObjectId, type Document } from "mongodb";

import {
    getCollection,
    runMongoTransaction,
} from "@/lib/database";

import { getDeliveryCharge } from "@/lib/shipping/delivery-settings.service";

import type {
    CreateOrderInput,
    PaymentMethod,
    ShippingAddressInput,
} from "./order-validation.schema";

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
    productNameSnapshot: string;
    imageSnapshot?: string | null;
};

type ProductDocument = Document & {
    _id: ObjectId;
    name: string;
    categoryId: ObjectId;
    basePriceMinor: number;
    currency: string;
    status: string;
};

type VariantDocument = Document & {
    _id: ObjectId;
    productId: ObjectId;
    sku: string;
    variantName: string;
    priceMinor: number;
    isActive: boolean;
};

type InventoryDocument = Document & {
    _id: ObjectId;
    productId: ObjectId;
    variantId: ObjectId | null;
    availableQty: number;
    reservedQty: number;
};

type CouponDocument = Document & {
    _id: ObjectId;
    code: string;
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

export class OrderError extends Error {
    constructor(
        message: string,
        public statusCode = 400
    ) {
        super(message);
        this.name = "OrderError";
    }
}

type PreparedOrderItem = {
    productId: ObjectId;
    variantId: ObjectId | null;
    categoryId: ObjectId;
    productNameSnapshot: string;
    skuSnapshot: string | null;
    imageSnapshot: string | null;
    quantity: number;
    unitPriceMinor: number;
    lineSubtotalMinor: number;
    discountMinor: number;
    lineTotalMinor: number;
};

function assertSafeMoney(value: number, message: string) {
    if (
        !Number.isSafeInteger(value) ||
        value < 0 ||
        value > 2_147_483_647
    ) {
        throw new OrderError(message);
    }
}

function generateOrderNumber() {
    const date = new Date()
        .toISOString()
        .slice(0, 10)
        .replace(/-/g, "");

    const random = randomBytes(5)
        .toString("hex")
        .toUpperCase();

    return `KZ-${date}-${random}`;
}
function generatePaymentTransactionId() {
    const random = randomBytes(5)
        .toString("hex")
        .toUpperCase();

    return `KZP-${Date.now()}-${random}`;
}

function calculateCouponDiscount(
    eligibleSubtotalMinor: number,
    coupon: CouponDocument
): number {
    assertSafeMoney(
        eligibleSubtotalMinor,
        "Invalid eligible subtotal"
    );

    if (eligibleSubtotalMinor <= 0) {
        throw new OrderError("Invalid eligible subtotal");
    }

    if (
        !Number.isSafeInteger(coupon.discountValue) ||
        coupon.discountValue <= 0
    ) {
        throw new OrderError("Invalid coupon discount");
    }

    let discountMinor: number;

    if (coupon.discountType === "PERCENTAGE") {
        if (coupon.discountValue > 100) {
            throw new OrderError("Invalid percentage discount");
        }

        const discount =
            (
                BigInt(eligibleSubtotalMinor) *
                BigInt(coupon.discountValue)
            ) / BigInt(100);

        discountMinor = Number(discount);

        if (coupon.maximumDiscountMinor != null) {
            assertSafeMoney(
                coupon.maximumDiscountMinor,
                "Invalid maximum coupon discount"
            );

            discountMinor = Math.min(
                discountMinor,
                coupon.maximumDiscountMinor
            );
        }
    } else if (coupon.discountType === "FIXED") {
        if (coupon.maximumDiscountMinor != null) {
            throw new OrderError("Invalid fixed coupon configuration");
        }

        discountMinor = coupon.discountValue;
    } else {
        throw new OrderError("Invalid coupon discount type");
    }

    discountMinor = Math.min(
        discountMinor,
        eligibleSubtotalMinor
    );

    assertSafeMoney(
        discountMinor,
        "Invalid coupon discount"
    );

    if (discountMinor <= 0) {
        throw new OrderError(
            "Coupon does not provide a valid discount"
        );
    }

    return discountMinor;
}


function allocateCouponDiscount(
    items: PreparedOrderItem[],
    coupon: CouponDocument | null,
    discountMinor: number
) {
    if (!coupon || discountMinor === 0) {
        return;
    }

    const eligibleItems = items.filter((item) => {
        return (
            coupon.scope === "GLOBAL" || (coupon.scope === "CATEGORY" && coupon.categoryId?.equals(item.categoryId)) || (coupon.scope === "PRODUCT" && coupon.productIds?.some((id) => id.equals(item.productId)))
        );
    });

    const eligibleSubtotal = eligibleItems.reduce(
        (total, item) => total + item.lineSubtotalMinor,
        0
    );

    if (eligibleSubtotal <= 0) {
        throw new OrderError("No eligible products for this coupon");
    }

    let allocated = 0;

    for (const item of eligibleItems) {
        const share = Number(
            (
                BigInt(discountMinor) *
                BigInt(item.lineSubtotalMinor)
            ) / BigInt(eligibleSubtotal)
        );

        item.discountMinor = share;
        allocated += share;
    }

    let remainder = discountMinor - allocated;

    for (const item of eligibleItems) {
        if (remainder <= 0) break;

        const remainingCapacity =
            item.lineSubtotalMinor - item.discountMinor;

        const extra = Math.min(remainingCapacity, remainder);

        item.discountMinor += extra;
        remainder -= extra;
    }

    if (remainder !== 0) {
        throw new OrderError("Unable to allocate coupon discount", 500);
    }

    for (const item of items) {
        item.lineTotalMinor =
            item.lineSubtotalMinor - item.discountMinor;
    }
}


async function prepareOrderItems(
    cartItems: CartItemDocument[],
    session: import("mongodb").ClientSession
): Promise<PreparedOrderItem[]> {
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
        .find(
            {
                _id: { $in: productIds },
                status: "PUBLISHED",
                currency: "BDT",
            },
            { session }
        )
        .toArray();

    const productMap = new Map(
        products.map((product) => [
            product._id.toString(),
            product,
        ])
    );

    const variantsCollection =
        await getCollection<VariantDocument>("product_variants");

    const allVariants = await variantsCollection
        .find(
            {
                productId: { $in: productIds },
            },
            { session }
        )
        .toArray();

    const variantsByProduct = new Map<string, VariantDocument[]>();
    const variantMap = new Map<string, VariantDocument>();

    for (const variant of allVariants) {
        const productKey = variant.productId.toString();
        const existing =
            variantsByProduct.get(productKey) ?? [];

        existing.push(variant);

        variantsByProduct.set(productKey, existing);
        variantMap.set(variant._id.toString(), variant);
    }

    const prepared: PreparedOrderItem[] = [];

    for (const cartItem of cartItems) {
        if (
            !Number.isSafeInteger(cartItem.quantity) ||
            cartItem.quantity <= 0
        ) {
            throw new OrderError("Invalid cart item quantity");
        }

        const product = productMap.get(
            cartItem.productId.toString()
        );

        if (!product) {
            throw new OrderError(
                "A product in your cart is no longer available",
                409
            );
        }

        let unitPriceMinor = product.basePriceMinor;
        let productName = product.name;
        let skuSnapshot: string | null = null;

        const variantId = cartItem.variantId ?? null;

        const productVariants =
            variantsByProduct.get(product._id.toString()) ?? [];

        if (productVariants.length > 0 && !variantId) {
            throw new OrderError(
                "Please select a product variant before checkout",
                409
            );
        }

        if (variantId) {
            const variant = variantMap.get(
                variantId.toString()
            );

            if (
                !variant ||
                !variant.productId.equals(product._id) ||
                !variant.isActive
            ) {
                throw new OrderError(
                    "A product variant in your cart is unavailable",
                    409
                );
            }

            unitPriceMinor = variant.priceMinor;

            productName =
                `${product.name} - ${variant.variantName}`;

            skuSnapshot = variant.sku;
        }

        assertSafeMoney(
            unitPriceMinor,
            "Invalid product price"
        );

        const lineSubtotalMinor =
            unitPriceMinor * cartItem.quantity;

        assertSafeMoney(
            lineSubtotalMinor,
            "Order item total is too large"
        );

        prepared.push({
            productId: product._id,
            variantId,
            categoryId: product.categoryId,
            productNameSnapshot: productName,
            skuSnapshot,
            imageSnapshot: cartItem.imageSnapshot ?? null,
            quantity: cartItem.quantity,
            unitPriceMinor,
            lineSubtotalMinor,
            discountMinor: 0,
            lineTotalMinor: lineSubtotalMinor,
        });
    }

    return prepared;
}


async function reserveInventory(
    items: PreparedOrderItem[],
    session: import("mongodb").ClientSession
) {
    const inventory =
        await getCollection<InventoryDocument>("inventory");

    for (const item of items) {
        const result = await inventory.updateOne(
            {
                productId: item.productId,
                variantId: item.variantId,
                availableQty: { $gte: item.quantity },
            },
            {
                $inc: {
                    availableQty: -item.quantity,
                    reservedQty: item.quantity,
                },
                $set: {
                    updatedAt: new Date(),
                },
            },
            { session }
        );

        if (result.modifiedCount !== 1) {
            throw new OrderError(
                "Insufficient stock for one or more products",
                409
            );
        }
    }
}

async function validateAndReserveCoupon(
    code: string | null,
    userId: ObjectId | null,
    session: import("mongodb").ClientSession
): Promise<CouponDocument | null> {
    if (!code) return null;

    const normalizedCode = code.trim().toUpperCase();

    if (!normalizedCode) {
        throw new OrderError("Invalid coupon code");
    }

    const coupons =
        await getCollection<CouponDocument>("coupons");

    const coupon = await coupons.findOne(
        { code: normalizedCode },
        { session }
    );

    if (!coupon || !coupon.isActive) {
        throw new OrderError("Coupon is unavailable");
    }

    const now = new Date();

    if (
        !(coupon.startsAt instanceof Date) ||
        !(coupon.expiresAt instanceof Date) ||
        !Number.isFinite(coupon.startsAt.getTime()) ||
        !Number.isFinite(coupon.expiresAt.getTime()) ||
        coupon.expiresAt <= coupon.startsAt ||
        now < coupon.startsAt ||
        now >= coupon.expiresAt
    ) {
        throw new OrderError("Coupon is not currently available");
    }

    if (
        !Number.isSafeInteger(coupon.discountValue) ||
        coupon.discountValue <= 0 ||
        (coupon.discountType !== "PERCENTAGE" &&
            coupon.discountType !== "FIXED") ||
        (coupon.discountType === "PERCENTAGE" &&
            coupon.discountValue > 100) ||
        !Number.isSafeInteger(coupon.minimumOrderMinor) ||
        coupon.minimumOrderMinor < 0 ||
        !Number.isSafeInteger(coupon.perUserLimit) ||
        coupon.perUserLimit <= 0 ||
        !Number.isSafeInteger(coupon.usedCount) ||
        coupon.usedCount < 0
    ) {
        throw new OrderError("Invalid coupon configuration", 500);
    }

    if (
        coupon.discountType === "FIXED" &&
        coupon.maximumDiscountMinor != null
    ) {
        throw new OrderError("Invalid coupon configuration", 500);
    }

    if (
        coupon.discountType === "PERCENTAGE" &&
        coupon.maximumDiscountMinor != null &&
        (
            !Number.isSafeInteger(coupon.maximumDiscountMinor) ||
            coupon.maximumDiscountMinor <= 0
        )
    ) {
        throw new OrderError("Invalid coupon configuration", 500);
    }

    if (
        coupon.usageLimit !== null &&
        coupon.usageLimit !== undefined
    ) {
        if (
            !Number.isSafeInteger(coupon.usageLimit) ||
            coupon.usageLimit <= 0 ||
            coupon.usedCount >= coupon.usageLimit
        ) {
            throw new OrderError("Coupon usage limit reached");
        }
    }

    const usages =
        await getCollection("coupon_usages");

    if (userId) {
        const userUsageCount = await usages.countDocuments(
            {
                couponId: coupon._id,
                userId,
            },
            { session }
        );

        if (userUsageCount >= coupon.perUserLimit) {
            throw new OrderError(
                "You have reached this coupon's usage limit"
            );
        }
    }

    // Exact usedCount matching protects the reservation
    // against stale reads and concurrent updates.

    const reservationFilter: Document = {
        _id: coupon._id,
        isActive: true,
        usedCount: coupon.usedCount,
        startsAt: { $lte: now },
        expiresAt: { $gt: now },
    };

    // Enforce the global usage cap atomically.
    if (
        coupon.usageLimit !== null &&
        coupon.usageLimit !== undefined
    ) {
        reservationFilter.$expr = {
            $lt: ["$usedCount", coupon.usageLimit],
        };
    }

    const result = await coupons.updateOne(
        reservationFilter,
        {
            $inc: { usedCount: 1 },
            $set: { updatedAt: now },
        },
        { session }
    );


    if (result.modifiedCount !== 1) {
        throw new OrderError("Coupon usage limit reached");
    }

    return coupon;
}


export async function createOrder(
    userId: string | null,
    input: CreateOrderInput
) {
    if (userId !== null && !ObjectId.isValid(userId)) {
        throw new OrderError("Invalid user ID");
    }

    const userObjectId = userId ? new ObjectId(userId) : null;

    const address: ShippingAddressInput = input.shippingAddress;
    const paymentMethod: PaymentMethod = input.paymentMethod;
    const paymentTransactionId =
        paymentMethod === "COD"
            ? null
            : generatePaymentTransactionId();

    // Resolve the admin-configured delivery charge.
    const delivery = await getDeliveryCharge(address.district);

    assertSafeMoney(
        delivery.chargeMinor,
        "Invalid delivery charge configuration"
    );

    const carts = await getCollection<CartDocument>("carts");
    const cartItemsCollection =
        await getCollection<CartItemDocument>("cart_items");

    let cart: CartDocument | null = null;
    if (userObjectId) {
        cart = await carts.findOne({
            userId: userObjectId,
        });

        if (!cart) {
            throw new OrderError("Cart is empty");
        }

        const existingItems = await cartItemsCollection
            .find({ cartId: cart._id })
            .toArray();

        if (existingItems.length === 0) {
            throw new OrderError("Cart is empty");
        }
    } else if (!input.items || input.items.length === 0) {
        throw new OrderError("Cart is empty");
    }

    const couponCode = input.couponCode ?? null;

    return runMongoTransaction(async (session) => {
        let currentCart: CartDocument | null = null;
        let currentItems: CartItemDocument[] = [];

        if (userObjectId && cart) {
            currentCart = await carts.findOne(
                {
                    _id: cart._id,
                    userId: userObjectId,
                },
                { session }
            );

            if (!currentCart) {
                throw new OrderError("Cart is no longer available", 409);
            }

            currentItems = await cartItemsCollection
                .find(
                    { cartId: currentCart._id },
                    { session }
                )
                .toArray();

            if (currentItems.length === 0) {
                throw new OrderError("Cart is empty");
            }
        } else {
            const guestCartId = new ObjectId();
            currentItems = (input.items ?? []).map((item) => ({
                _id: new ObjectId(),
                cartId: guestCartId,
                productId: new ObjectId(item.productId),
                variantId: item.variantId ? new ObjectId(item.variantId) : null,
                quantity: item.quantity,
                unitPriceMinor: 0,
                productNameSnapshot: "",
                imageSnapshot: null,
            }));
        }

        const items = await prepareOrderItems(
            currentItems,
            session
        );

        const productLocks = await getCollection("products");
        const uniqueProductIds = [
            ...new Map(
                items.map((item) => [
                    item.productId.toString(),
                    item.productId,
                ])
            ).values(),
        ];

        for (const productId of uniqueProductIds) {
            const lockResult = await productLocks.updateOne(
                { _id: productId, status: "PUBLISHED", currency: "BDT" },
                { $inc: { orderLockVersion: 1 } },
                { session },
            );

            if (lockResult.matchedCount !== 1) {
                throw new OrderError("A product in your cart is no longer available");
            }
        }

        const subtotalMinor = items.reduce(
            (total, item) => total + item.lineSubtotalMinor,
            0
        );

        assertSafeMoney(subtotalMinor, "Order subtotal is too large");

        const coupon = await validateAndReserveCoupon(
            couponCode,
            userObjectId,
            session
        );

        let eligibleSubtotalMinor = 0;
        let discountMinor = 0;

        if (coupon) {
            eligibleSubtotalMinor = items.reduce(
                (total, item) => {
                    const eligible =
                        coupon.scope === "GLOBAL" || (coupon.scope === "CATEGORY" && coupon.categoryId?.equals(item.categoryId)) || (coupon.scope === "PRODUCT" && coupon.productIds?.some((id) => id.equals(item.productId)));

                    return eligible
                        ? total + item.lineSubtotalMinor
                        : total;
                },
                0
            );

            if (eligibleSubtotalMinor <= 0) {
                throw new OrderError(
                    "No eligible products in cart for this coupon"
                );
            }

            if (
                eligibleSubtotalMinor <
                coupon.minimumOrderMinor
            ) {
                throw new OrderError(
                    "Minimum eligible order amount not reached"
                );
            }

            discountMinor = calculateCouponDiscount(
                eligibleSubtotalMinor,
                coupon
            );

            allocateCouponDiscount(
                items,
                coupon,
                discountMinor
            );
        }

        const taxMinor = 0;

        const totalMinor =
            subtotalMinor -
            discountMinor +
            delivery.chargeMinor +
            taxMinor;

        assertSafeMoney(totalMinor, "Order total is too large");

        // Reserve stock atomically inside the transaction.
        await reserveInventory(items, session);

        const now = new Date();
        const orderId = new ObjectId();
        const orderNumber = generateOrderNumber();

        const orders = await getCollection("orders");

        await orders.insertOne(
            {
                _id: orderId,
                orderNumber,
                userId: userObjectId,
                guestEmail: userObjectId ? null : (input.guestEmail ?? null),
                guestPhone: userObjectId ? null : address.phone,
                status: "PENDING",
                paymentStatus: "PENDING",
                paymentMethod,
                subtotalMinor,
                discountMinor,
                shippingChargeMinor: delivery.chargeMinor,
                deliveryZoneNameSnapshot: delivery.zoneName,
                taxMinor,
                totalMinor,
                currency: "BDT",
                couponCode: coupon?.code ?? null,
                shippingAddressSnapshot: {
                    ...address,
                },
                billingAddressSnapshot: null,
                customerNote: input.customerNote ?? null,
                adminNote: null,
                placedAt: now,
                deliveredAt: null,
                cancelledAt: null,
                createdAt: now,
                updatedAt: now,
            },
            { session }
        );

        const orderItems = await getCollection("order_items");

        await orderItems.insertMany(
            items.map((item) => ({
                _id: new ObjectId(),
                orderId,
                productId: item.productId,
                variantId: item.variantId,
                productNameSnapshot: item.productNameSnapshot,
                skuSnapshot: item.skuSnapshot,
                imageSnapshot: item.imageSnapshot,
                quantity: item.quantity,
                unitPriceMinor: item.unitPriceMinor,
                discountMinor: item.discountMinor,
                lineTotalMinor: item.lineTotalMinor,
                createdAt: now,
            })),
            { session }
        );

        if (coupon) {
            const usages = await getCollection("coupon_usages");

            await usages.insertOne(
                {
                    _id: new ObjectId(),
                    couponId: coupon._id,
                    userId: userObjectId,
                    orderId,
                    createdAt: now,
                },
                { session }
            );
        }

        const payments = await getCollection("payments");

        await payments.insertOne(
            {
                _id: new ObjectId(),
                orderId,
                userId: userObjectId,
                provider:
                    paymentMethod === "COD"
                        ? "COD"
                        : "SSLCOMMERZ",
                paymentMethod,
                transactionId: paymentTransactionId,
                amountMinor: totalMinor,
                currency: "BDT",
                status: "PENDING",
                providerReference: null,
                paidAt: null,
                failureReason: null,
                createdAt: now,
                updatedAt: now,
            },
            { session }
        );

        // Delete only the cart items used by this order for authenticated users.
        // Items added concurrently after checkout began are preserved.
        if (userObjectId && currentCart) {
            await cartItemsCollection.deleteMany(
                {
                    _id: {
                        $in: currentItems.map((item) => item._id),
                    },
                    cartId: currentCart._id,
                },
                { session }
            );
        }

        return {
            orderId: orderId.toString(),
            orderNumber,
            currency: "BDT",
            paymentMethod,
            paymentStatus: "PENDING",
            subtotalMinor,
            discountMinor,
            shippingChargeMinor: delivery.chargeMinor,
            taxMinor,
            totalMinor,
            couponCode: coupon?.code ?? null,
            deliveryZoneName: delivery.zoneName,
            itemCount: items.length,
        };
    });
}



export async function getUserOrders(userId: string) {
    if (!ObjectId.isValid(userId)) {
        throw new OrderError("Invalid user ID");
    }

    const userObjectId = new ObjectId(userId);

    const orders = await getCollection("orders");
    const orderItems = await getCollection("order_items");

    const userOrders = await orders
        .find({ userId: userObjectId })
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray();

    const results = await Promise.all(
        userOrders.map(async (order) => {
            const items = await orderItems
                .find({ orderId: order._id })
                .sort({ createdAt: 1 })
                .toArray();

            return {
                orderId: order._id.toString(),
                orderNumber: order.orderNumber,
                status: order.status,
                paymentStatus: order.paymentStatus,
                paymentMethod: order.paymentMethod ?? null,
                subtotalMinor: order.subtotalMinor,
                discountMinor: order.discountMinor,
                shippingChargeMinor: order.shippingChargeMinor,
                taxMinor: order.taxMinor,
                totalMinor: order.totalMinor,
                currency: order.currency,
                couponCode: order.couponCode,
                shippingAddress: order.shippingAddressSnapshot,
                createdAt: order.createdAt,
                items: items.map((item) => ({
                    productName: item.productNameSnapshot,
                    sku: item.skuSnapshot,
                    image: item.imageSnapshot,
                    quantity: item.quantity,
                    unitPriceMinor: item.unitPriceMinor,
                    discountMinor: item.discountMinor,
                    lineTotalMinor: item.lineTotalMinor,
                })),
            };
        })
    );

    return results;
}

