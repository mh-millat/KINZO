
import "server-only";

import { ObjectId, type Document } from "mongodb";

import {
    getCollection,
    runMongoTransaction,
} from "@/lib/database";

import {
    querySslCommerzTransactionStatus,
    SslCommerzStatusQueryError,
} from "./sslcommerz-status-query.service";

type PaymentDocument = Document & {
    _id: ObjectId;
    orderId: ObjectId;
    userId: ObjectId | null;
    provider: string;
    providerReference?: string | null;
    transactionId?: string | null;
    amountMinor: number;
    status: string;
};

type OrderDocument = Document & {
    _id: ObjectId;
    userId: ObjectId | null;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    couponCode?: string | null;
};

type OrderItemDocument = Document & {
    _id: ObjectId;
    orderId: ObjectId;
    productId: ObjectId;
    variantId: ObjectId | null;
    quantity: number;
    productNameSnapshot: string;
};

type InventoryDocument = Document & {
    productId: ObjectId;
    variantId: ObjectId | null;
    availableQty: number;
    reservedQty: number;
};

type CouponUsageDocument = Document & {
    _id: ObjectId;
    couponId: ObjectId;
    userId: ObjectId | null;
    orderId: ObjectId;
};

export class PaymentReleaseError extends Error {
    constructor(
        message: string,
        public statusCode = 409
    ) {
        super(message);
        this.name = "PaymentReleaseError";
    }
}

export async function releaseFailedSslCommerzPayment(
    transactionId: string
) {
    if (!/^KZP-\d{13}-[A-F0-9]{10}$/.test(transactionId)) {
        throw new PaymentReleaseError(
            "Invalid payment transaction ID",
            400
        );
    }

    const paymentCollection =
        await getCollection<PaymentDocument>("payments");

    const matchingPayments = await paymentCollection
        .find({
            provider: "SSLCOMMERZ",
            transactionId,
        })
        .limit(2)
        .toArray();

    if (matchingPayments.length !== 1) {
        throw new PaymentReleaseError(
            "Unique payment record not found",
            404
        );
    }

    const localPayment = matchingPayments[0];
    const sessionKey = localPayment.providerReference;

    if (
        typeof sessionKey !== "string" ||
        !/^[a-zA-Z0-9]{5,50}$/.test(sessionKey)
    ) {
        throw new PaymentReleaseError(
            "Payment session reference is missing"
        );
    }

    const verified =
        await querySslCommerzTransactionStatus(transactionId);

    const terminalFailureStatuses = new Set([
        "FAILED",
        "CANCELLED",
        "EXPIRED",
        "UNATTEMPTED",
    ]);

    if (
        !terminalFailureStatuses.has(verified.status) ||
        verified.transactionId !== transactionId ||
        verified.paymentId !== localPayment._id.toString()
    ) {
        throw new PaymentReleaseError(
            "Gateway transaction verification failed"
        );
    }

    const paymentObjectId = new ObjectId(verified.paymentId);
    const orderObjectId = new ObjectId(verified.orderId);
    const userObjectId =
        verified.userId === "guest"
            ? null
            : new ObjectId(verified.userId);

    return runMongoTransaction(async (session) => {
        const payments =
            await getCollection<PaymentDocument>("payments");

        const orders =
            await getCollection<OrderDocument>("orders");

        const orderItems =
            await getCollection<OrderItemDocument>("order_items");

        const inventory =
            await getCollection<InventoryDocument>("inventory");

        const stockMovements =
            await getCollection("stock_movements");

        const couponUsages =
            await getCollection<CouponUsageDocument>("coupon_usages");

        const coupons =
            await getCollection("coupons");

        const payment = await payments.findOne(
            {
                _id: paymentObjectId,
                orderId: orderObjectId,
                userId: userObjectId,
                provider: "SSLCOMMERZ",
                providerReference: sessionKey,
                transactionId: verified.transactionId,
            },
            { session }
        );

        if (!payment) {
            throw new PaymentReleaseError(
                "Payment record not found",
                404
            );
        }

        // Idempotency: never release the same payment twice.
        if (payment.status === "FAILED") {
            return {
                success: true,
                alreadyReleased: true,
                orderId: orderObjectId.toString(),
                orderNumber: verified.orderNumber,
                paymentStatus: "FAILED",
            };
        }

        if (payment.status !== "PENDING") {
            throw new PaymentReleaseError(
                "Payment is not eligible for release"
            );
        }

        if (payment.amountMinor !== verified.amountMinor) {
            throw new PaymentReleaseError(
                "Payment amount mismatch"
            );
        }

        const order = await orders.findOne(
            {
                _id: orderObjectId,
                userId: userObjectId,
                status: "PENDING",
                paymentStatus: "PENDING",
            },
            { session }
        );

        if (!order) {
            throw new PaymentReleaseError(
                "Order is not eligible for payment release"
            );
        }

        const items = await orderItems.find(
            { orderId: orderObjectId },
            { session }
        ).toArray();

        if (items.length === 0) {
            throw new PaymentReleaseError(
                "Order items not found",
                500
            );
        }

        const now = new Date();

        // Mark payment as failed before releasing resources.
        const paymentUpdate = await payments.updateOne(
            {
                _id: paymentObjectId,
                status: "PENDING",
            },
            {
                $set: {
                    status: "FAILED",
                    failureReason: `Gateway confirmed transaction ${verified.status}`,
                    updatedAt: now,
                },
            },
            { session }
        );

        if (paymentUpdate.modifiedCount !== 1) {
            throw new PaymentReleaseError(
                "Payment status could not be updated"
            );
        }

        const orderUpdate = await orders.updateOne(
            {
                _id: orderObjectId,
                status: "PENDING",
                paymentStatus: "PENDING",
            },
            {
                $set: {
                    status: "CANCELLED",
                    paymentStatus: "FAILED",
                    cancelledAt: now,
                    updatedAt: now,
                },
            },
            { session }
        );

        if (orderUpdate.modifiedCount !== 1) {
            throw new PaymentReleaseError(
                "Order status could not be updated"
            );
        }

        // Return reserved inventory to available stock.
        for (const item of items) {
            if (
                !Number.isSafeInteger(item.quantity) ||
                item.quantity <= 0
            ) {
                throw new PaymentReleaseError(
                    "Invalid order item quantity",
                    500
                );
            }

            const inventoryUpdate = await inventory.updateOne(
                {
                    productId: item.productId,
                    variantId: item.variantId,
                    reservedQty: {
                        $gte: item.quantity,
                    },
                },
                {
                    $inc: {
                        reservedQty: -item.quantity,
                        availableQty: item.quantity,
                    },
                    $set: {
                        updatedAt: now,
                    },
                },
                { session }
            );

            if (inventoryUpdate.modifiedCount !== 1) {
                throw new PaymentReleaseError(
                    "Reserved inventory could not be released"
                );
            }

            await stockMovements.insertOne(
                {
                    _id: new ObjectId(),
                    productId: item.productId,
                    variantId: item.variantId,
                    movementType: "RELEASE",
                    quantity: item.quantity,
                    referenceId: orderObjectId,
                    note: `Failed online payment stock release: ${order.orderNumber}`,
                    createdBy: userObjectId ?? orderObjectId,
                    createdAt: now,
                },
                { session }
            );
        }

        // Release coupon usage if this order used a coupon.

        // Release coupon usage if this order used a coupon.
        const couponUsage = await couponUsages.findOne(
            { orderId: orderObjectId },
            { session }
        );

        if (order.couponCode) {
            if (!couponUsage) {
                throw new PaymentReleaseError(
                    "Coupon usage record not found"
                );
            }

            // Ensure the usage belongs to this order's customer.
            const userMatches = userObjectId
                ? Boolean(couponUsage.userId && couponUsage.userId.equals(userObjectId))
                : couponUsage.userId == null;

            if (!userMatches) {
                throw new PaymentReleaseError(
                    "Coupon usage user mismatch"
                );
            }

            // Match both coupon ID and the order's coupon code.
            const couponUpdate = await coupons.updateOne(
                {
                    _id: couponUsage.couponId,
                    code: order.couponCode,
                    usedCount: { $gte: 1 },
                },
                {
                    $inc: { usedCount: -1 },
                    $set: { updatedAt: now },
                },
                { session }
            );

            if (couponUpdate.modifiedCount !== 1) {
                throw new PaymentReleaseError(
                    "Coupon usage counter could not be released"
                );
            }

            // Delete only the verified user's usage for this order.
            const usageDelete = await couponUsages.deleteOne(
                {
                    _id: couponUsage._id,
                    orderId: orderObjectId,
                    userId: userObjectId,
                },
                { session }
            );

            if (usageDelete.deletedCount !== 1) {
                throw new PaymentReleaseError(
                    "Coupon usage record could not be released"
                );
            }
        } else if (couponUsage) {
            throw new PaymentReleaseError(
                "Unexpected coupon usage record found"
            );
        }


        return {
            success: true,
            alreadyReleased: false,
            orderId: orderObjectId.toString(),
            orderNumber: order.orderNumber,
            paymentStatus: "FAILED",
        };
    });
}
