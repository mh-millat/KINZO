import "server-only";

import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/database";
import { getInventoryDashboardSummary } from "@/lib/inventory/inventory.service";

type SalesAggregate = {
  _id: null;
  totalSalesMinor: number;
};

type RecentAdminOrder = {
  _id: ObjectId;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalMinor: number;
  placedAt: Date;
};

function getDhakaDateRange(daysAgo: number) {
  const now = new Date();
  const dhakaDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  const [year, month, day] = dhakaDate.split("-").map(Number);
  const todayStart = Date.UTC(year, month - 1, day) - 6 * 60 * 60 * 1000;
  const start = todayStart - daysAgo * 24 * 60 * 60 * 1000;

  return {
    start: new Date(start),
    end: new Date(todayStart + 24 * 60 * 60 * 1000),
  };
}

async function getPaidSales(start?: Date, end?: Date) {
  const orders = await getCollection("orders");
  const match: Record<string, unknown> = {
    paymentStatus: "PAID",
    status: { $ne: "CANCELLED" },
  };

  if (start || end) {
    match.placedAt = {
      ...(start ? { $gte: start } : {}),
      ...(end ? { $lt: end } : {}),
    };
  }

  const result = await orders.aggregate<SalesAggregate>([
    { $match: match },
    {
      $group: {
        _id: null,
        totalSalesMinor: { $sum: "$totalMinor" },
      },
    },
  ]).toArray();

  return result[0]?.totalSalesMinor ?? 0;
}

export async function getAdminDashboardMetrics() {
  const products = await getCollection("products");
  const orders = await getCollection("orders");
  const users = await getCollection("users");
  const today = getDhakaDateRange(0);
  const lastSevenDays = getDhakaDateRange(6);

  const [
    totalProducts,
    totalOrders,
    totalCustomers,
    totalSalesMinor,
    todaySalesMinor,
    lastSevenDaysSalesMinor,
    pendingOrders,
    inventorySummary,
  ] = await Promise.all([
    products.countDocuments({}),
    orders.countDocuments({}),
    users.countDocuments({ role: "MEMBER" }),
    getPaidSales(),
    getPaidSales(today.start, today.end),
    getPaidSales(lastSevenDays.start, today.end),
    orders.countDocuments({
      status: "PENDING",
    }),
    getInventoryDashboardSummary(),
  ]);

  return {
    totalProducts,
    totalOrders,
    totalCustomers,
    totalSalesMinor,
    todaySalesMinor,
    lastSevenDaysSalesMinor,
    pendingOrders,
    lowStockItems: inventorySummary.inventory.lowStockItems,
    outOfStockItems: inventorySummary.inventory.outOfStockItems,
  };
}

export async function getRecentAdminOrders(): Promise<{
  orderId: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalMinor: number;
  placedAt: Date;
}[]> {
  const orders = await getCollection("orders");

  const recentOrders = await orders
    .find<RecentAdminOrder>(
      {},
      {
        projection: {
          _id: 1,
          orderNumber: 1,
          status: 1,
          paymentStatus: 1,
          totalMinor: 1,
          placedAt: 1,
        },
      }
    )
    .sort({ placedAt: -1 })
    .limit(5)
    .toArray();

  return recentOrders.map(({ _id, ...order }) => ({
    ...order,
    orderId: _id.toString(),
  }));
}