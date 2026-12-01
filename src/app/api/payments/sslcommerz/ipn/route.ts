
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
    finalizeSslCommerzPayment,
    PaymentFinalizationError,
} from "@/lib/payments/sslcommerz-payment-finalization.service";

import {
    SslCommerzVerificationError,
} from "@/lib/payments/sslcommerz-verification.service";

import {
    releaseFailedSslCommerzPayment,
    PaymentReleaseError,
} from "@/lib/payments/sslcommerz-payment-release.service";

import {
    SslCommerzStatusQueryError,
} from "@/lib/payments/sslcommerz-status-query.service";

export const runtime = "nodejs";

const TRANSACTION_ID_REGEX =
    /^KZP-\d{13}-[A-F0-9]{10}$/;

const VALIDATION_ID_REGEX =
    /^[a-zA-Z0-9]{5,50}$/;

const FAILURE_STATUSES = new Set([
    "FAILED",
    "CANCELLED",
    "EXPIRED",
    "UNATTEMPTED",
]);

export async function POST(request: NextRequest) {
    try {
        let formData: FormData;

        try {
            formData = await request.formData();
        } catch {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid IPN callback data",
                },
                { status: 400 }
            );
        }

        const rawStatus = formData.get("status");
        const rawTransactionId = formData.get("tran_id");
        const rawValidationId = formData.get("val_id");

        if (typeof rawStatus !== "string") {
            return NextResponse.json(
                {
                    success: false,
                    message: "Payment status is required",
                },
                { status: 400 }
            );
        }

        const gatewayStatus = rawStatus.trim().toUpperCase();

        // Successful payment must be verified through val_id.
        if (
            gatewayStatus === "VALID" ||
            gatewayStatus === "VALIDATED"
        ) {
            if (
                typeof rawValidationId !== "string" ||
                !VALIDATION_ID_REGEX.test(rawValidationId)
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Valid payment validation ID is required",
                    },
                    { status: 400 }
                );
            }

            const result =
                await finalizeSslCommerzPayment(rawValidationId);

            return NextResponse.json({
                success: true,
                message: result.alreadyFinalized
                    ? "Payment was already confirmed"
                    : "IPN payment confirmed",
                order: result,
            });
        }

        // Failure/cancellation callbacks are not trusted by themselves.
        // The release service performs a separate gateway status query.
        if (FAILURE_STATUSES.has(gatewayStatus)) {
            if (
                typeof rawTransactionId !== "string" ||
                !TRANSACTION_ID_REGEX.test(rawTransactionId)
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Valid payment transaction ID is required",
                    },
                    { status: 400 }
                );
            }

            const result =
                await releaseFailedSslCommerzPayment(rawTransactionId);

            return NextResponse.json({
                success: true,
                message: result.alreadyReleased
                    ? "Payment resources were already released"
                    : "Failed payment resources released",
                order: result,
            });
        }

        // Pending or unknown statuses must never release inventory/coupons.
        return NextResponse.json(
            {
                success: false,
                message: "Payment status is not eligible for finalization or release",
            },
            { status: 409 }
        );
    } catch (error) {
        return apiErrorResponse(error, error instanceof PaymentFinalizationError || error instanceof SslCommerzVerificationError || error instanceof PaymentReleaseError || error instanceof SslCommerzStatusQueryError ? error : undefined);
    }
}

