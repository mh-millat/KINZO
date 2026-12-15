import "server-only";

import { ObjectId, type Document } from "mongodb";

import {
    getCollection,
    runMongoTransaction,
} from "@/lib/database";
import type { AdminOrderUpdateInput } from "./admin-order-validation.schema";
import { AdminOrderError } from "./admin-order.service";

type OrderDocument = Document & {
    _id: ObjectId;
    userId: ObjectId | null;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    paymentMethod: string;
    couponCode?: string | null;
    couponCodes?: string[];
    adminNote?: string | null;
    shippingChargeMinor: number;
};

type PaymentDocument = Document & {
    _id: ObjectId;
    orderId: ObjectId;
    userId: ObjectId;
    provider: string;
    status: string;
};

type OrderItemDocument = Document & {
    _id: ObjectId;
    orderId: ObjectId;
    productId: ObjectId;
    variantId: ObjectId | null;
    quantity: number;
    productNameSnapshot: string;
};

type CouponUsageDocument = Document & {
    _id: ObjectId;
    couponId: ObjectId;
    userId: ObjectId | null;
    orderId: ObjectId;
};

const transitions: Record<string, string[]> = {
    PENDING: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["PROCESSING", "CANCELLED"],
    PROCESSING: ["SHIPPED", "CANCELLED"],
    SHIPPED: ["DELIVERED"],
    DELIVERED: [],
    CANCELLED: [],
};

function getClientIp(requestMeta?: {
    ipAddress?: string | null;
    userAgent?: string | null;
}) {
    return {
        ipAddress: requestMeta?.ipAddress?.slice(0, 100) ?? null,
        userAgent: requestMeta?.userAgent?.slice(0, 300) ?? null,
    };
}

export async function updateAdminOrder(
    orderId: string,
    adminId: string,
    input: AdminOrderUpdateInput,
    requestMeta?: {
        ipAddress?: string | null;
        userAgent?: string | null;
    }
) {
    if (!ObjectId.isValid(orderId) || !ObjectId.isValid(adminId)) {
        throw new AdminOrderError("Invalid order or admin ID", 400);
    }

    const id = new ObjectId(orderId);
    const actorId = new ObjectId(adminId);
    const now = new Date();

    return runMongoTransaction(async (session) => {
        const orders = await getCollection<OrderDocument>("orders");
        const payments = await getCollection<PaymentDocument>("payments");
        const itemsCollection =
            await getCollection<OrderItemDocument>("order_items");
        const inventory = await getCollection("inventory");
        const stockMovements = await getCollection("stock_movements");
        const couponUsages =
            await getCollection<CouponUsageDocument>("coupon_usages");
        const coupons = await getCollection("coupons");
        const shipments = await getCollection("shipments");
        const adminLogs = await getCollection("admin_logs");

        const order = await orders.findOne(
            { _id: id },
            { session }
        );

        if (!order) {
            throw new AdminOrderError("Order not found", 404);
        }

        const update: Record<string, unknown> = {
            updatedAt: now,
        };

        const auditActions: string[] = [];
        const metadata: Record<string, unknown> = {};

        if (input.adminNote !== undefined) {
            update.adminNote = input.adminNote;
            auditActions.push("ADMIN_NOTE_UPDATED");
        }

        if (input.status !== undefined) {
            const nextStatus = input.status;

            if (!transitions[order.status]?.includes(nextStatus)) {
                throw new AdminOrderError(
                    `Invalid order status transition: ${order.status} to ${nextStatus}`,
                    409
                );
            }

            const payment = await payments.findOne(
                { orderId: id },
                { session, sort: { createdAt: -1 } }
            );

            if (!payment) {
                throw new AdminOrderError("Order payment record not found");
            }

            if (nextStatus === "CONFIRMED") {
                if (
                    order.status !== "PENDING" ||
                    (order.paymentMethod !== "COD" && order.paymentStatus !== "PAID")
                ) {
                    throw new AdminOrderError(
                        "Only pending COD orders or paid online orders can be confirmed",
                        409
                    );
                }
                update.confirmedAt = now;
            }

            if (nextStatus === "CANCELLED") {
                if (
                    !["PENDING", "CONFIRMED", "PROCESSING"].includes(order.status)
                ) {
                    throw new AdminOrderError(
                        "Only orders prior to shipment can be cancelled here",
                        409
                    );
                }

                const orderItems = await itemsCollection
                    .find({ orderId: id }, { session })
                    .toArray();

                if (!orderItems.length) {
                    throw new AdminOrderError(
                        "Order items not found; cancellation was stopped"
                    );
                }

                for (const item of orderItems) {
                    if (
                        !Number.isSafeInteger(item.quantity) ||
                        item.quantity <= 0
                    ) {
                        throw new AdminOrderError(
                            "Invalid order item quantity"
                        );
                    }

                    const isPaidOrder = order.paymentStatus === "PAID";
                    const result = await inventory.updateOne(
                        {
                            productId: item.productId,
                            variantId: item.variantId,
                            ...(isPaidOrder ? {} : { reservedQty: { $gte: item.quantity } }),
                        },
                        {
                            $inc: isPaidOrder
                                ? { availableQty: item.quantity }
                                : {
                                    reservedQty: -item.quantity,
                                    availableQty: item.quantity,
                                },
                            $set: { updatedAt: now },
                        },
                        { session }
                    );

                    if (result.modifiedCount !== 1) {
                        throw new AdminOrderError(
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
                            referenceId: id,
                            note: `Admin cancelled COD order: ${order.orderNumber}`,
                            createdBy: actorId,
                            createdAt: now,
                        },
                        { session }
                    );
                }

                const couponUsagesForOrder = await couponUsages.find({ orderId: id }, { session }).toArray();
                const couponCodes = order.couponCodes?.length ? order.couponCodes : order.couponCode ? order.couponCode.split(", ") : [];
                if (couponUsagesForOrder.length !== couponCodes.length) {
                    if (couponUsagesForOrder.length || couponCodes.length) throw new AdminOrderError("Coupon usage records do not match this order");
                }
                const usagePairs = await Promise.all(couponUsagesForOrder.map(async (usage) => ({
                    usage,
                    coupon: await coupons.findOne({ _id: usage.couponId }, { session, projection: { code: 1 } }),
                })));
                const usageCodes = usagePairs.map(({ coupon }) => coupon?.code).filter((code): code is string => typeof code === "string");
                if (usageCodes.length !== couponCodes.length || [...usageCodes].sort().join("\0") !== [...couponCodes].sort().join("\0")) {
                    throw new AdminOrderError("Coupon usage records do not match this order");
                }
                for (const { usage, coupon } of usagePairs) {
                    const code = coupon?.code;
                    if (typeof code !== "string") throw new AdminOrderError("Verified coupon usage record not found");
                    const userMatches = order.userId ? Boolean(usage.userId && usage.userId.equals(order.userId)) : usage.userId == null;
                    if (!userMatches) throw new AdminOrderError("Coupon usage user mismatch");
                    const couponUpdate = await coupons.updateOne({ _id: usage.couponId, code, usedCount: { $gte: 1 } }, { $inc: { usedCount: -1 }, $set: { updatedAt: now } }, { session });
                    if (couponUpdate.modifiedCount !== 1) throw new AdminOrderError("Coupon usage counter could not be released");
                    const usageDelete = await couponUsages.deleteOne({ _id: usage._id, orderId: id, userId: order.userId }, { session });
                    if (usageDelete.deletedCount !== 1) throw new AdminOrderError("Coupon usage record could not be released");
                }

                update.cancelledAt = now;
            }

            if (nextStatus === "SHIPPED") {
                const courierName = input.courierName?.trim();

                if (!courierName) {
                    throw new AdminOrderError("Courier name is required");
                }

                const existingShipment = await shipments.findOne(
                    { orderId: id },
                    { session, sort: { createdAt: -1 } }
                );

                const shipmentData = {
                    courierName,
                    trackingNumber: input.trackingNumber?.trim() || null,
                    trackingUrl: input.trackingUrl ?? null,
                    status: "SHIPPED",
                    shippingChargeMinor: order.shippingChargeMinor,
                    shippedAt: now,
                    updatedAt: now,
                };

                if (existingShipment) {
                    const shipmentResult = await shipments.updateOne(
                        {
                            _id: existingShipment._id,
                            orderId: id,
                        },
                        { $set: shipmentData },
                        { session }
                    );

                    if (shipmentResult.matchedCount !== 1) {
                        throw new AdminOrderError(
                            "Shipment update failed; refresh and try again",
                            409
                        );
                    }
                } else {
                    const shipmentResult = await shipments.insertOne(
                        {
                            _id: new ObjectId(),
                            orderId: id,
                            ...shipmentData,
                            deliveredAt: null,
                            createdAt: now,
                        },
                        { session }
                    );

                    if (!shipmentResult.acknowledged) {
                        throw new AdminOrderError(
                            "Shipment creation failed",
                            500
                        );
                    }
                }
            }

            if (nextStatus === "DELIVERED") {
                const shippedShipment = await shipments.findOne(
                    { orderId: id, status: "SHIPPED" },
                    { session }
                );

                if (!shippedShipment) {
                    throw new AdminOrderError(
                        "A shipped shipment record is required before delivery",
                        409
                    );
                }

                const shipmentUpdate = await shipments.updateOne(
                    {
                        _id: shippedShipment._id,
                        orderId: id,
                        status: "SHIPPED",
                    },
                    {
                        $set: {
                            status: "DELIVERED",
                            deliveredAt: now,
                            updatedAt: now,
                        },
                    },
                    { session }
                );

                if (shipmentUpdate.modifiedCount !== 1) {
                    throw new AdminOrderError(
                        "Shipment delivery update failed",
                        409
                    );
                }

                if (order.paymentMethod === "COD") {
                    const deliveredOrderItems = await itemsCollection
                        .find({ orderId: id }, { session })
                        .toArray();

                    if (!deliveredOrderItems.length) {
                        throw new AdminOrderError(
                            "Order items not found; delivery was stopped"
                        );
                    }

                    for (const item of deliveredOrderItems) {
                        if (
                            !Number.isSafeInteger(item.quantity) ||
                            item.quantity <= 0
                        ) {
                            throw new AdminOrderError(
                                "Invalid order item quantity"
                            );
                        }

                        const inventoryUpdate = await inventory.updateOne(
                            {
                                productId: item.productId,
                                variantId: item.variantId,
                                reservedQty: { $gte: item.quantity },
                            },
                            {
                                $inc: {
                                    reservedQty: -item.quantity,
                                },
                                $set: { updatedAt: now },
                            },
                            { session }
                        );

                        if (inventoryUpdate.modifiedCount !== 1) {
                            throw new AdminOrderError(
                                "Reserved inventory could not be finalized"
                            );
                        }

                        await stockMovements.insertOne(
                            {
                                _id: new ObjectId(),
                                productId: item.productId,
                                variantId: item.variantId,
                                movementType: "SALE",
                                quantity: item.quantity,
                                referenceId: id,
                                note: `COD order delivered: ${order.orderNumber}`,
                                createdBy: actorId,
                                createdAt: now,
                            },
                            { session }
                        );
                    }

                    if (order.paymentStatus !== "PAID") {
                        update.paymentStatus = "PAID";
                        update.paidAt = now;
                        metadata.paymentStatusUpdated = "PAID";

                        if (payment.status !== "PAID") {
                            const paymentUpdate = await payments.updateOne(
                                { _id: payment._id, orderId: id },
                                {
                                    $set: {
                                        status: "PAID",
                                        paidAt: now,
                                        updatedAt: now,
                                    },
                                },
                                { session }
                            );

                            if (paymentUpdate.matchedCount !== 1) {
                                throw new AdminOrderError(
                                    "Payment status update failed",
                                    409
                                );
                            }
                        }
                    }
                }

                update.deliveredAt = now;
            }

            update.status = nextStatus;
            auditActions.push("ORDER_STATUS_CHANGED");
            metadata.previousStatus = order.status;
            metadata.nextStatus = nextStatus;
        }

        if (auditActions.length === 0) {
            throw new AdminOrderError("No valid update supplied");
        }

        const updated = await orders.updateOne(
            {
                _id: id,
                status: order.status,
                paymentStatus: order.paymentStatus,
            },
            { $set: update },
            { session }
        );

        if (updated.modifiedCount !== 1) {
            throw new AdminOrderError(
                "Order changed concurrently; refresh and try again",
                409
            );
        }

        const requestInfo = getClientIp(requestMeta);

        await adminLogs.insertOne(
            {
                _id: new ObjectId(),
                adminId: actorId,
                action: auditActions.join(","),
                resourceType: "ORDER",
                resourceId: id,
                description: `Admin updated order ${order.orderNumber}`,
                ipAddress: requestInfo.ipAddress,
                userAgent: requestInfo.userAgent,
                metadata: {
                    ...metadata,
                    adminNoteUpdated: input.adminNote !== undefined,
                    shipmentUpdated: input.status === "SHIPPED",
                },
                createdAt: now,
            },
            { session }
        );

        return {
            orderId,
            orderNumber: order.orderNumber,
            previousStatus: order.status,
            status: input.status ?? order.status,
            adminNoteUpdated: input.adminNote !== undefined,
        };
    });
}



