import "server-only";

import { ObjectId, type Document, type Filter } from "mongodb";

import { getCollection } from "@/lib/database";
import type { AdminOrderListInput } from "./admin-order-validation.schema";

export class AdminOrderError extends Error {
    constructor(message: string, public statusCode = 400) {
        super(message);
        this.name = "AdminOrderError";
    }
}

function escapeRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getAdminOrders(filters: AdminOrderListInput) {
    const orders = await getCollection("orders");
    const users = await getCollection("users");
    const orderItems = await getCollection("order_items");
    const payments = await getCollection("payments");

    const query: Filter<Document> = {};

    if (filters.status) {
        query.status = filters.status;
    } else if (filters.view === "UNCONFIRMED") {
        query.status = "PENDING";
    } else if (filters.view === "CONFIRMED") {
        query.status = {
            $in: ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"],
        };
    }
    if (filters.paymentStatus) query.paymentStatus = filters.paymentStatus;
    if (filters.paymentMethod) query.paymentMethod = filters.paymentMethod;

    if (filters.fromDate || filters.toDate) {
        const createdAt: Record<string, Date> = {};

        if (filters.fromDate) {
            createdAt.$gte = new Date(`${filters.fromDate}T00:00:00.000Z`);
        }

        if (filters.toDate) {
            createdAt.$lt = new Date(
                `${filters.toDate}T00:00:00.000Z`
            );
            createdAt.$lt.setUTCDate(createdAt.$lt.getUTCDate() + 1);
        }

        query.createdAt = createdAt;
    }

    if (filters.search) {
        const search = escapeRegex(filters.search.trim());
        const pattern = new RegExp(search, "i");
        const searchTerms = filters.search.trim().split(/\s+/).filter(Boolean);

        const userSearchConditions: Filter<Document>[] = [
            { firstName: pattern },
            { lastName: pattern },
            { phone: pattern },
            { email: pattern },
        ];

        if (searchTerms.length > 1) {
            userSearchConditions.push({
                $and: [
                    { firstName: new RegExp(`^${escapeRegex(searchTerms[0])}$`, "i") },
                    { lastName: new RegExp(`^${escapeRegex(searchTerms.slice(1).join(" "))}$`, "i") },
                ],
            });
        }

        const matchingUsers = await users
            .find({ $or: userSearchConditions })
            .project({ _id: 1 })
            .limit(500)
            .toArray();

        const matchingUserIds = matchingUsers.map((user) => user._id);

        query.$or = [
            { orderNumber: pattern },
            { guestEmail: pattern },
            { guestPhone: pattern },
            { "shippingAddressSnapshot.fullName": pattern },
            { "shippingAddressSnapshot.phone": pattern },
            ...(matchingUserIds.length
                ? [{ userId: { $in: matchingUserIds } }]
                : []),
        ];
    }

    const skip = (filters.page - 1) * filters.limit;

    const [total, orderDocuments, statusSummary] = await Promise.all([
        orders.countDocuments(query),
        orders
            .find(query)
            .sort({ createdAt: -1, _id: -1 })
            .skip(skip)
            .limit(filters.limit)
            .toArray(),
        orders.aggregate([
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                },
            },
        ]).toArray(),
    ]);

    const orderIds = orderDocuments.map((order) => order._id);
    const userIds = [
        ...new Map(
            orderDocuments
                .filter((order) => Boolean(order.userId))
                .map((order) => [
                    String(order.userId),
                    order.userId,
                ])
        ).values(),
    ];

    const [itemDocuments, userDocuments, paymentDocuments] =
        orderIds.length
            ? await Promise.all([
                orderItems.find({ orderId: { $in: orderIds } })
                    .sort({ createdAt: 1 })
                    .toArray(),
                users.find({ _id: { $in: userIds } })
                    .project({
                        firstName: 1,
                        lastName: 1,
                        email: 1,
                        phone: 1,
                    })
                    .toArray(),
                payments.find({ orderId: { $in: orderIds } })
                    .sort({ createdAt: -1 })
                    .toArray(),
            ])
            : [[], [], []];

    const userMap = new Map(
        userDocuments.map((user) => [String(user._id), user])
    );

    const itemsMap = new Map<string, Document[]>();
    for (const item of itemDocuments) {
        const key = String(item.orderId);
        const current = itemsMap.get(key) ?? [];
        current.push(item);
        itemsMap.set(key, current);
    }

    const paymentMap = new Map<string, Document>();
    for (const payment of paymentDocuments) {
        const key = String(payment.orderId);
        if (!paymentMap.has(key)) paymentMap.set(key, payment);
    }

    const data = orderDocuments.map((order) => {
        const user = order.userId ? userMap.get(String(order.userId)) : undefined;
        const payment = paymentMap.get(String(order._id));
        const shipping = (order.shippingAddressSnapshot ?? null) as Record<string, unknown> | null;

        return {
            orderId: String(order._id),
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
            couponCode: order.couponCode ?? null,
            couponCodes: Array.isArray(order.couponCodes) ? order.couponCodes : (order.couponCode ? [order.couponCode] : []),
            shippingAddress: shipping,
            confirmedAt: order.confirmedAt ?? null,
            createdAt: order.createdAt,
            customer: user
                ? {
                    name: [user.firstName, user.lastName]
                        .filter(Boolean)
                        .join(" "),
                    email: user.email ?? null,
                    phone: user.phone ?? null,
                }
                : shipping
                    ? {
                        name: `${String(shipping.fullName ?? "Guest")} (Guest)`,
                        email: typeof order.guestEmail === "string" ? order.guestEmail : null,
                        phone: typeof shipping.phone === "string" ? shipping.phone : (typeof order.guestPhone === "string" ? order.guestPhone : null),
                    }
                    : null,
            payment: payment
                ? {
                    provider: payment.provider,
                    status: payment.status,
                    transactionId: payment.transactionId ?? null,
                    amountMinor: payment.amountMinor,
                    paidAt: payment.paidAt ?? null,
                }
                : null,
            items: (itemsMap.get(String(order._id)) ?? []).map((item) => ({
                productName: item.productNameSnapshot,
                sku: item.skuSnapshot ?? null,
                image: item.imageSnapshot ?? null,
                quantity: item.quantity,
                unitPriceMinor: item.unitPriceMinor,
                discountMinor: item.discountMinor ?? 0,
                couponDiscounts: Array.isArray(item.couponDiscounts) ? item.couponDiscounts : [],
                lineTotalMinor: item.lineTotalMinor,
            })),
        };
    });

    const summary = {
        total: statusSummary.reduce(
            (sum, item) => sum + Number(item.count ?? 0),
            0
        ),
        pending: 0,
        confirmed: 0,
        processing: 0,
        shipped: 0,
        delivered: 0,
        cancelled: 0,
    };

    for (const item of statusSummary) {
        const key = String(item._id).toLowerCase() as
            | "pending"
            | "confirmed"
            | "processing"
            | "shipped"
            | "delivered"
            | "cancelled";

        if (key in summary) {
            summary[key] = Number(item.count ?? 0);
        }
    }

    return {
        data,
        pagination: {
            page: filters.page,
            limit: filters.limit,
            total,
            totalPages: Math.ceil(total / filters.limit),
        },
        summary,
    };
}


export async function getAdminOrderDetails(orderId: string) {
    if (!ObjectId.isValid(orderId)) {
        throw new AdminOrderError("Invalid order ID");
    }

    const id = new ObjectId(orderId);

    const orders = await getCollection("orders");
    const users = await getCollection("users");
    const orderItems = await getCollection("order_items");
    const payments = await getCollection("payments");
    const shipments = await getCollection("shipments");
    const adminLogs = await getCollection("admin_logs");

    const order = await orders.findOne({ _id: id });

    if (!order) {
        throw new AdminOrderError("Order not found", 404);
    }

    const [customer, items, paymentRecords, shipmentRecords, logs] =
        await Promise.all([
            order.userId
                ? users.findOne(
                    { _id: order.userId },
                    {
                        projection: {
                            firstName: 1,
                            lastName: 1,
                            email: 1,
                            phone: 1,
                            status: 1,
                            createdAt: 1,
                        },
                    }
                )
                : Promise.resolve(null),
            orderItems.find({ orderId: id })
                .sort({ createdAt: 1 })
                .toArray(),
            payments.find({ orderId: id })
                .sort({ createdAt: -1 })
                .toArray(),
            shipments.find({ orderId: id })
                .sort({ createdAt: -1 })
                .toArray(),
            adminLogs.find({
                resourceType: "ORDER",
                resourceId: id,
            })
                .sort({ createdAt: -1 })
                .limit(100)
                .toArray(),
        ]);

    return {
        order: {
            orderId: String(order._id),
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
            couponCode: order.couponCode ?? null,
            couponCodes: Array.isArray(order.couponCodes) ? order.couponCodes : (order.couponCode ? [order.couponCode] : []),
            couponDiscountBreakdown: Array.isArray(order.couponDiscountBreakdown) ? order.couponDiscountBreakdown : [],
            deliveryZoneName: order.deliveryZoneNameSnapshot ?? null,
            shippingAddress: order.shippingAddressSnapshot,
            billingAddress: order.billingAddressSnapshot ?? null,
            customerNote: order.customerNote ?? null,
            adminNote: order.adminNote ?? null,
            placedAt: order.placedAt,
            deliveredAt: order.deliveredAt ?? null,
            cancelledAt: order.cancelledAt ?? null,
            createdAt: order.createdAt,
            updatedAt: order.updatedAt,
        },
        customer: customer
            ? {
                customerId: String(customer._id),
                name: [customer.firstName, customer.lastName]
                    .filter(Boolean)
                    .join(" "),
                email: customer.email ?? null,
                phone: customer.phone ?? null,
                status: customer.status ?? null,
                joinedAt: customer.createdAt ?? null,
            }
            : order.shippingAddressSnapshot
                ? {
                    customerId: "guest",
                    name: `${String((order.shippingAddressSnapshot as Record<string, unknown>).fullName ?? "Guest")} (Guest)`,
                    email: typeof order.guestEmail === "string" ? order.guestEmail : null,
                    phone:
                        typeof (order.shippingAddressSnapshot as Record<string, unknown>).phone === "string"
                            ? String((order.shippingAddressSnapshot as Record<string, unknown>).phone)
                            : typeof order.guestPhone === "string"
                                ? order.guestPhone
                                : null,
                    status: "GUEST",
                    joinedAt: null,
                }
                : null,
        items: items.map((item) => ({
            itemId: String(item._id),
            productId: String(item.productId),
            variantId: item.variantId ? String(item.variantId) : null,
            productName: item.productNameSnapshot,
            sku: item.skuSnapshot ?? null,
            image: item.imageSnapshot ?? null,
            quantity: item.quantity,
            unitPriceMinor: item.unitPriceMinor,
            discountMinor: item.discountMinor,
            couponDiscounts: Array.isArray(item.couponDiscounts) ? item.couponDiscounts : [],
            lineTotalMinor: item.lineTotalMinor,
        })),
        payments: paymentRecords.map((payment) => ({
            paymentId: String(payment._id),
            provider: payment.provider,
            paymentMethod: payment.paymentMethod,
            transactionId: payment.transactionId ?? null,
            amountMinor: payment.amountMinor,
            currency: payment.currency,
            status: payment.status,
            providerReference: payment.providerReference ?? null,
            paidAt: payment.paidAt ?? null,
            failureReason: payment.failureReason ?? null,
            createdAt: payment.createdAt,
            updatedAt: payment.updatedAt,
        })),
        shipments: shipmentRecords.map((shipment) => ({
            shipmentId: String(shipment._id),
            courierName: shipment.courierName,
            trackingNumber: shipment.trackingNumber ?? null,
            trackingUrl: shipment.trackingUrl ?? null,
            status: shipment.status,
            shippingChargeMinor: shipment.shippingChargeMinor,
            shippedAt: shipment.shippedAt ?? null,
            deliveredAt: shipment.deliveredAt ?? null,
            createdAt: shipment.createdAt,
            updatedAt: shipment.updatedAt,
        })),
        timeline: [
            ...logs.map((log) => ({
                action: log.action,
                description: log.description ?? null,
                metadata: log.metadata ?? null,
                createdAt: log.createdAt,
            })),
            ...paymentRecords.flatMap((payment) => {
                const events: Array<{ action: string; description: string; metadata: Record<string, unknown>; createdAt: Date | null | undefined }> = [{
                    action: "PAYMENT_INITIATED",
                    description: `Payment initiated via ${payment.provider}`,
                    metadata: {
                        paymentId: String(payment._id),
                        status: payment.status,
                    },
                    createdAt: payment.createdAt,
                }];

                if (payment.status === "PAID" && payment.paidAt) {
                    events.push({
                        action: "PAYMENT_PAID",
                        description: "Payment successfully verified",
                        metadata: {
                            paymentId: String(payment._id),
                            transactionId: payment.transactionId ?? null,
                        },
                        createdAt: payment.paidAt,
                    });
                } else if (payment.status === "FAILED") {
                    events.push({
                        action: "PAYMENT_FAILED",
                        description: payment.failureReason
                            ? `Payment failed: ${payment.failureReason}`
                            : "Payment failed",
                        metadata: {
                            paymentId: String(payment._id),
                        },
                        createdAt: payment.updatedAt,
                    });
                }

                return events;
            }),
            ...shipmentRecords.flatMap((shipment) => {
                const events = [];

                if (shipment.shippedAt || shipment.status === "SHIPPED") {
                    events.push({
                        action: "SHIPMENT_SHIPPED",
                        description: `Order shipped via ${shipment.courierName}`,
                        metadata: {
                            shipmentId: String(shipment._id),
                            trackingNumber: shipment.trackingNumber ?? null,
                        },
                        createdAt: shipment.shippedAt ?? shipment.createdAt,
                    });
                }

                if (shipment.deliveredAt || shipment.status === "DELIVERED") {
                    events.push({
                        action: "SHIPMENT_DELIVERED",
                        description: "Shipment marked as delivered",
                        metadata: {
                            shipmentId: String(shipment._id),
                        },
                        createdAt: shipment.deliveredAt ?? shipment.updatedAt,
                    });
                }

                return events;
            }),
        ],
    };
}



