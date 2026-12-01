
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
    finalizeSslCommerzPayment,
    PaymentFinalizationError,
} from "@/lib/payments/sslcommerz-payment-finalization.service";

import {
    SslCommerzVerificationError,
} from "@/lib/payments/sslcommerz-verification.service";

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
                    message: "Invalid payment callback data",
                },
                { status: 400 }
            );
        }

        const validationId = formData.get("val_id");

        if (
            typeof validationId !== "string" ||
            !/^[a-zA-Z0-9]{5,50}$/.test(validationId)
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Valid payment validation ID is required",
                },
                { status: 400 }
            );
        }

        await finalizeSslCommerzPayment(validationId);

        return NextResponse.redirect(
            new URL("/payment/success", request.url),
            303
        );
    } catch (error) {
        return apiErrorResponse(error, error instanceof PaymentFinalizationError || error instanceof SslCommerzVerificationError ? error : undefined);
    }
}

