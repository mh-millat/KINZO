import { NextRequest, NextResponse } from "next/server";

import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import { apiErrorResponse } from "@/lib/api-error";
import { getAdminSalesReportExportRows } from "@/lib/admin/admin-sales-reports.service";
import { adminSalesReportFilterSchema } from "@/lib/admin/admin-sales-reports-validation.schema";

export const runtime = "nodejs";

function escapeCsvCell(value: unknown): string {
    let text = value instanceof Date
        ? value.toISOString()
        : String(value ?? "");

    // Prevent spreadsheet formula injection.
    if (/^[\s]*[=+\-@]/.test(text)) {
        text = `'${text}`;
    }

    return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user) {
            return NextResponse.json(
                { success: false, message: "Authentication required" },
                { status: 401 }
            );
        }

        if (!hasAdminAccess(user)) {
            return NextResponse.json(
                { success: false, message: "Admin access required" },
                { status: 403 }
            );
        }

        const parsed = adminSalesReportFilterSchema.safeParse(
            Object.fromEntries(request.nextUrl.searchParams.entries())
        );

        if (!parsed.success) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid sales report filters",
                    errors: parsed.error.flatten(),
                },
                { status: 400 }
            );
        }

        const rows = await getAdminSalesReportExportRows(parsed.data);

        const headers = [
            "Order Number",
            "Order Status",
            "Payment Status",
            "Payment Method",
            "Subtotal (BDT)",
            "Discount (BDT)",
            "Shipping Charge (BDT)",
            "Total (BDT)",
            "Placed At (UTC)",
        ];

        const csv = [
            headers.map(escapeCsvCell).join(","),
            ...rows.map((order) => [
                order.orderNumber,
                order.status,
                order.paymentStatus,
                order.paymentMethod,
                (order.subtotalMinor / 100).toFixed(2),
                (order.discountMinor / 100).toFixed(2),
                (order.shippingChargeMinor / 100).toFixed(2),
                (order.totalMinor / 100).toFixed(2),
                order.placedAt,
            ].map(escapeCsvCell).join(",")),
        ].join("\r\n");

        const date = new Date().toISOString().slice(0, 10);

        return new NextResponse(`\uFEFF${csv}`, {
            status: 200,
            headers: {
                "Content-Type": "text/csv; charset=utf-8",
                "Content-Disposition": `attachment; filename="kinzo-sales-report-${date}.csv"`,
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        return apiErrorResponse(error);
    }
}

