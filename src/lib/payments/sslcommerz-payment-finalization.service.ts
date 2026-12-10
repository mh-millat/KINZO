
import "server-only";

import { ObjectId, type Document } from "mongodb";

import {
    getCollection,
    runMongoTransaction,
} from "@/lib/database";

import {
    validateSslCommerzTransaction,
} from "./sslcommerz-verification.service";

type PaymentDocument = Document & {
    _id: ObjectId;
    orderId: ObjectId;
    userId: ObjectId | null;
    provider: string;
    amountMinor: number;
    status: string;
    transactionId?: string | null;
};

type OrderDocument = Document & {
    _id: ObjectId;
    userId: ObjectId | null;
    orderNumber: string;
    status: string;
    paymentStatus: string;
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
    reservedQty: number;
};

export class PaymentFinalizationError extends Error {
    constructor(
        message: string,
        public statusCode = 409
    ) {
        super(message);
        this.name = "PaymentFinalizationError";
    }
}

export async function finalizeSslCommerzPayment(
    validationId: string
) {
    // Verify transaction directly with SSLCOMMERZ first.
    const verified =
        await validateSslCommerzTransaction(validationId);

    const paymentObjectId =
        new ObjectId(verified.paymentId);

    const orderObjectId =
        new ObjectId(verified.orderId);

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

        const payment = await payments.findOne(
            {
                _id: paymentObjectId,
                orderId: orderObjectId,
                userId: userObjectId,
                provider: "SSLCOMMERZ",
                transactionId: verified.transactionId,
            },
            { session }
        );

        if (!payment) {
            throw new PaymentFinalizationError(
                "Payment record not found",
                404
            );
        }

        // Idempotency: never finalize the same payment twice.
        if (payment.status === "PAID") {
            return {
                success: true,
                alreadyFinalized: true,
                orderId: orderObjectId.toString(),
                orderNumber: verified.orderNumber,
                paymentStatus: "PAID",
            };
        }

        if (payment.status !== "PENDING") {
            throw new PaymentFinalizationError(
                "Payment is not pending"
            );
        }

        if (payment.amountMinor !== verified.amountMinor) {
            throw new PaymentFinalizationError(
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
            throw new PaymentFinalizationError(
                "Order is not eligible for payment finalization"
            );
        }

        const items = await orderItems.find(
            { orderId: orderObjectId },
            { session }
        ).toArray();

        if (items.length === 0) {
            throw new PaymentFinalizationError(
                "Order items not found"
            );
        }

        const now = new Date();

        // Confirm payment atomically.
        const paymentUpdate = await payments.updateOne(
            {
                _id: paymentObjectId,
                status: "PENDING",
            },
            {
                $set: {
                    status: "PAID",
                    paidAt: now,
                    gatewayValidationId: verified.validationId,
                    bankTransactionId: verified.bankTransactionId,
                    gatewayValidatedAt: now,
                    updatedAt: now,
                },
            },
            { session }
        );

        if (paymentUpdate.modifiedCount !== 1) {
            throw new PaymentFinalizationError(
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
                    status: "CONFIRMED",
                    paymentStatus: "PAID",
                    updatedAt: now,
                },
            },
            { session }
        );

        if (orderUpdate.modifiedCount !== 1) {
            throw new PaymentFinalizationError(
                "Order status could not be updated"
            );
        }

        // Convert reserved stock into sold stock.
        for (const item of items) {
            if (
                !Number.isSafeInteger(item.quantity) ||
                item.quantity <= 0
            ) {
                throw new PaymentFinalizationError(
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
                    },
                    $set: {
                        updatedAt: now,
                    },
                },
                { session }
            );

            if (inventoryUpdate.modifiedCount !== 1) {
                throw new PaymentFinalizationError(
                    "Reserved inventory could not be finalized",
                    409
                );
            }

            await stockMovements.insertOne(
                {
                    _id: new ObjectId(),
                    productId: item.productId,
                    variantId: item.variantId,
                    movementType: "SALE",
                    quantity: item.quantity,
                    referenceId: orderObjectId,
                    note: `Online payment completed: ${order.orderNumber}`,
                    createdBy: userObjectId ?? orderObjectId,
                    createdAt: now,
                },
                { session }
            );
        }

        return {
            success: true,
            alreadyFinalized: false,
            orderId: orderObjectId.toString(),
            orderNumber: order.orderNumber,
            paymentStatus: "PAID",
        };
    });
}
