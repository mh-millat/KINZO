import "server-only";

import { getCollection } from "@/lib/database";
import type { AdminSalesReportFilter } from "./admin-sales-reports-validation.schema";

type DateRange = {
    start: Date;
    end: Date;
};

type OverviewAggregate = {
    _id: null;
    totalOrders: number;
    paidOrders: number;
    totalRevenueMinor: number;
    totalDiscountMinor: number;
    shippingRevenueMinor: number;
};

type CountAggregate = {
    _id: string;
    count: number;
    totalMinor: number;
};

type TrendAggregate = {
    _id: string;
    orders: number;
    revenueMinor: number;
};

type ProductAggregate = {
    _id: {
        productId: string | null;
        name: string;
    };
    quantity: number;
    revenueMinor: number;
    orderCount: number;
};

type PaymentAggregate = {
    _id: {
        method: string;
        status: string;
    };
    count: number;
    totalMinor: number;
};

export type AdminSalesReportExportOrder = {
    orderNumber: string;
    status: string;
    paymentStatus: string;
    paymentMethod: string;
    subtotalMinor: number;
    discountMinor: number;
    shippingChargeMinor: number;
    totalMinor: number;
    placedAt: Date;
};

function getDhakaTodayStart(): Date {
    const dhakaDate = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());

    const [year, month, day] = dhakaDate.split("-").map(Number);

    return new Date(
        Date.UTC(year, month - 1, day) - 6 * 60 * 60 * 1000
    );
}

function getDateRange(filter: AdminSalesReportFilter): DateRange {
    if (filter.range === "custom") {
        const [fromYear, fromMonth, fromDay] = filter.fromDate!.split("-").map(Number);
        const [toYear, toMonth, toDay] = filter.toDate!.split("-").map(Number);

        const start = Date.UTC(fromYear, fromMonth - 1, fromDay) - 6 * 60 * 60 * 1000;
        const end = Date.UTC(toYear, toMonth - 1, toDay + 1) - 6 * 60 * 60 * 1000;

        return {
            start: new Date(start),
            end: new Date(end),
        };
    }

    const end = getDhakaTodayStart();
    const daysAgo = filter.range === "today"
        ? 0
        : filter.range === "7d"
            ? 6
            : 29;

    return {
        start: new Date(end.getTime() - daysAgo * 24 * 60 * 60 * 1000),
        end: new Date(end.getTime() + 24 * 60 * 60 * 1000),
    };
}

function getOrderMatch(range: DateRange): Record<string, unknown> {
    return {
        placedAt: {
            $gte: range.start,
            $lt: range.end,
        },
    };
}

export async function getAdminSalesReport(filter: AdminSalesReportFilter) {
    const range = getDateRange(filter);
    const orderMatch = getOrderMatch(range);

    const orders = await getCollection("orders");
    const orderItems = await getCollection("order_items");

    const paidMatch = {
        ...orderMatch,
        paymentStatus: "PAID",
        status: { $ne: "CANCELLED" },
    };

    const codPendingMatch = {
        ...orderMatch,
        paymentMethod: "COD",
        paymentStatus: "PENDING",
        status: { $ne: "CANCELLED" },
    };

    const [
        overviewResult,
        statusBreakdown,
        paymentBreakdown,
        dailyTrends,
        topProducts,
        codPendingResult,
    ] = await Promise.all([
        orders.aggregate<OverviewAggregate>([
            { $match: orderMatch },
            {
                $group: {
                    _id: null,
                    totalOrders: { $sum: 1 },
                    paidOrders: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ["$paymentStatus", "PAID"] },
                                        { $ne: ["$status", "CANCELLED"] },
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                    totalRevenueMinor: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ["$paymentStatus", "PAID"] },
                                        { $ne: ["$status", "CANCELLED"] },
                                    ],
                                },
                                "$totalMinor",
                                0,
                            ],
                        },
                    },
                    totalDiscountMinor: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ["$paymentStatus", "PAID"] },
                                        { $ne: ["$status", "CANCELLED"] },
                                    ],
                                },
                                "$discountMinor",
                                0,
                            ],
                        },
                    },
                    shippingRevenueMinor: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ["$paymentStatus", "PAID"] },
                                        { $ne: ["$status", "CANCELLED"] },
                                    ],
                                },
                                "$shippingChargeMinor",
                                0,
                            ],
                        },
                    },
                },
            },
        ]).toArray(),

        orders.aggregate<CountAggregate>([
            { $match: orderMatch },
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                    totalMinor: { $sum: "$totalMinor" },
                },
            },
            { $sort: { count: -1 } },
        ]).toArray(),

        orders.aggregate<PaymentAggregate>([
            { $match: orderMatch },
            {
                $group: {
                    _id: {
                        method: { $ifNull: ["$paymentMethod", "UNKNOWN"] },
                        status: { $ifNull: ["$paymentStatus", "UNKNOWN"] },
                    },
                    count: { $sum: 1 },
                    totalMinor: { $sum: "$totalMinor" },
                },
            },
            { $sort: { "_id.method": 1, "_id.status": 1 } },
        ]).toArray(),

        orders.aggregate<TrendAggregate>([
            { $match: paidMatch },
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$placedAt",
                            timezone: "Asia/Dhaka",
                        },
                    },
                    orders: { $sum: 1 },
                    revenueMinor: { $sum: "$totalMinor" },
                },
            },
            { $sort: { _id: 1 } },
        ]).toArray(),

        orderItems.aggregate<ProductAggregate>([
            {
                $lookup: {
                    from: "orders",
                    localField: "orderId",
                    foreignField: "_id",
                    as: "order",
                },
            },
            { $unwind: "$order" },
            {
                $match: {
                    "order.paymentStatus": "PAID",
                    "order.status": { $ne: "CANCELLED" },
                    "order.placedAt": {
                        $gte: range.start,
                        $lt: range.end,
                    },
                },
            },
            {
                $group: {
                    _id: {
                        productId: { $ifNull: ["$productId", null] },
                        name: "$productNameSnapshot",
                    },
                    quantity: { $sum: "$quantity" },
                    revenueMinor: { $sum: "$lineTotalMinor" },
                    orderCount: { $addToSet: "$orderId" },
                },
            },
            {
                $project: {
                    _id: 1,
                    quantity: 1,
                    revenueMinor: 1,
                    orderCount: { $size: "$orderCount" },
                },
            },
            { $sort: { revenueMinor: -1, quantity: -1 } },
            { $limit: 10 },
        ]).toArray(),

        orders.aggregate<{
            _id: null;
            count: number;
            amountMinor: number;
        }>([
            { $match: codPendingMatch },
            {
                $group: {
                    _id: null,
                    count: { $sum: 1 },
                    amountMinor: { $sum: "$totalMinor" },
                },
            },
        ]).toArray(),
    ]);

    const overview = overviewResult[0];
    const codPending = codPendingResult[0];

    return {
        range: {
            from: range.start.toISOString(),
            to: range.end.toISOString(),
        },
        overview: {
            totalOrders: overview?.totalOrders ?? 0,
            paidOrders: overview?.paidOrders ?? 0,
            totalRevenueMinor: overview?.totalRevenueMinor ?? 0,
            averageOrderValueMinor: overview?.paidOrders
                ? Math.round(
                    (overview.totalRevenueMinor ?? 0) / overview.paidOrders
                )
                : 0,
            totalDiscountMinor: overview?.totalDiscountMinor ?? 0,
            shippingRevenueMinor: overview?.shippingRevenueMinor ?? 0,
        },
        statusBreakdown,
        paymentBreakdown,
        dailyTrends,
        topProducts,
        codPending: {
            count: codPending?.count ?? 0,
            amountMinor: codPending?.amountMinor ?? 0,
        },
    };
}

export async function getAdminSalesReportExportRows(
    filter: AdminSalesReportFilter
): Promise<AdminSalesReportExportOrder[]> {
    const range = getDateRange(filter);
    const orders = await getCollection("orders");

    return orders
        .find<AdminSalesReportExportOrder>(
            getOrderMatch(range),
            {
                projection: {
                    _id: 0,
                    orderNumber: 1,
                    status: 1,
                    paymentStatus: 1,
                    paymentMethod: 1,
                    subtotalMinor: 1,
                    discountMinor: 1,
                    shippingChargeMinor: 1,
                    totalMinor: 1,
                    placedAt: 1,
                },
            }
        )
        .sort({ placedAt: -1 })
        .limit(10000)
        .toArray();
}
