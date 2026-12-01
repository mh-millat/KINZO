
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
    releaseFailedSslCommerzPayment,
    PaymentReleaseError,
} from "@/lib/payments/sslcommerz-payment-release.service";

import {
    SslCommerzStatusQueryError,
} from "@/lib/payments/sslcommerz-status-query.service";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
    try {
        let formData: FormData;

        try {
            formData = await request.formData();
        } catch {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid payment cancellation callback data",
                },
                { status: 400 }
            );
        }

        const transactionId = formData.get("tran_id");

        if (
            typeof transactionId !== "string" ||
            !/^KZP-\d{13}-[A-F0-9]{10}$/.test(transactionId)
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Valid payment transaction ID is required",
                },
                { status: 400 }
            );
        }

        await releaseFailedSslCommerzPayment(transactionId);

        return NextResponse.redirect(
            new URL("/payment/cancelled", request.url),
            303
        );
    } catch (error) {
        return apiErrorResponse(error, error instanceof PaymentReleaseError || error instanceof SslCommerzStatusQueryError ? error : undefined);
    }
}

