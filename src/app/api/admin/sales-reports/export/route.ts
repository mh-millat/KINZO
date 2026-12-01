import { NextRequest, NextResponse } from "next/server";

import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import { apiErrorResponse } from "@/lib/api-error";
import { writeAdminAuditLog } from "@/lib/admin/admin-audit-log.service";
import { getAdminSalesReportExportRows } from "@/lib/admin/admin-sales-reports.service";
import { adminSalesReportFilterSchema } from "@/lib/admin/admin-sales-reports-validation.schema";

export const runtime = "nodejs";

function noStoreJson(body: unknown, status = 200) {
    return NextResponse.json(body, {
        status,
        headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
}

function escapeCsvCell(value: unknown): string {
    let text = value instanceof Date
        ? value.toISOString()
        : String(value ?? "");

    // Prevent spreadsheet formula injection.
    if (/^[\s]*[=+\-@]/.test(text) || /^[\t\r]/.test(text)) {
        text = `'${text}`;
    }

    return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user) {
            return noStoreJson(
                { success: false, message: "Authentication required" },
                401
            );
        }

        if (!hasAdminAccess(user)) {
            return noStoreJson(
                { success: false, message: "Admin access required" },
                403
            );
        }

        const parsed = adminSalesReportFilterSchema.safeParse(
            Object.fromEntries(request.nextUrl.searchParams.entries())
        );

        if (!parsed.success) {
            return noStoreJson(
                {
                    success: false,
                    message: "Invalid sales report filters",
                    errors: parsed.error.flatten(),
                },
                400
            );
        }

        const { rows, truncated } = await getAdminSalesReportExportRows(parsed.data);

        await writeAdminAuditLog({
            actorUserId: user.id,
            action: "SALES_REPORT_EXPORTED",
            resourceType: "SALES_REPORT",
            resourceId: parsed.data.range,
            description: `Exported sales report CSV (${parsed.data.range}, ${rows.length} rows)`,
            request,
            metadata: {
                range: parsed.data.range,
                fromDate: parsed.data.fromDate ?? null,
                toDate: parsed.data.toDate ?? null,
                rowCount: rows.length,
                truncated,
            },
        });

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
                "Cache-Control": "private, no-store, max-age=0",
                "X-Export-Truncated": truncated ? "true" : "false",
            },
        });
    } catch (error) {
        return apiErrorResponse(error);
    }
}
