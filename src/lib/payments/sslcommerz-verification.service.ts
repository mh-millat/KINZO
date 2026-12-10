
import "server-only";

import { ObjectId, type Document } from "mongodb";

import { getCollection } from "@/lib/database";
import { getSslCommerzConfig } from "./sslcommerz.config";

type PaymentDocument = Document & {
    _id: ObjectId;
    orderId: ObjectId;
    userId: ObjectId | null;
    provider: string;
    amountMinor: number;
    currency: string;
    status: string;
    transactionId?: string | null;
};

type OrderDocument = Document & {
    _id: ObjectId;
    userId: ObjectId | null;
    orderNumber: string;
    totalMinor: number;
    currency: string;
    status: string;
    paymentStatus: string;
};

type SslCommerzValidationResponse = {
    status?: string;
    tran_id?: string;
    val_id?: string;
    amount?: string;
    currency?: string;
    value_a?: string;
    value_b?: string;
    risk_level?: string;
    bank_tran_id?: string;
    tran_date?: string;
};

export class SslCommerzVerificationError extends Error {
    constructor(
        message: string,
        public statusCode = 400
    ) {
        super(message);
        this.name = "SslCommerzVerificationError";
    }
}

function amountToMinor(amount: string): number {
    if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
        throw new SslCommerzVerificationError(
            "Invalid gateway transaction amount"
        );
    }

    const [whole, fraction = ""] = amount.split(".");
    const minor = Number(whole) * 100 +
        Number(fraction.padEnd(2, "0"));

    if (!Number.isSafeInteger(minor)) {
        throw new SslCommerzVerificationError(
            "Invalid gateway transaction amount"
        );
    }

    return minor;
}

export async function validateSslCommerzTransaction(
    validationId: string
) {
    if (
        typeof validationId !== "string" ||
        validationId.length < 5 ||
        validationId.length > 50 ||
        !/^[a-zA-Z0-9]+$/.test(validationId)
    ) {
        throw new SslCommerzVerificationError(
            "Invalid payment validation ID"
        );
    }

    const config = getSslCommerzConfig();

    const validationUrl = new URL(config.validationApiUrl);

    validationUrl.search = new URLSearchParams({
        val_id: validationId,
        store_id: config.storeId,
        store_passwd: config.storePassword,
        format: "json",
    }).toString();

    let response: Response;

    try {
        response = await fetch(validationUrl, {
            method: "GET",
            cache: "no-store",
        });
    } catch {
        throw new SslCommerzVerificationError(
            "Unable to connect to payment validation service",
            502
        );
    }

    if (!response.ok) {
        throw new SslCommerzVerificationError(
            "Payment validation request failed",
            502
        );
    }

    let gatewayData: SslCommerzValidationResponse;

    try {
        gatewayData = await response.json();
    } catch {
        throw new SslCommerzVerificationError(
            "Invalid payment validation response",
            502
        );
    }

    if (
        gatewayData.status !== "VALID" &&
        gatewayData.status !== "VALIDATED"
    ) {
        throw new SslCommerzVerificationError(
            "Payment has not been successfully validated",
            409
        );
    }

    if (gatewayData.risk_level !== "0") {
        throw new SslCommerzVerificationError(
            "Payment requires manual risk review",
            409
        );
    }

    if (
        !gatewayData.tran_id ||
        !gatewayData.val_id ||
        !gatewayData.amount ||
        gatewayData.currency !== "BDT"
    ) {
        throw new SslCommerzVerificationError(
            "Incomplete gateway transaction information",
            409
        );
    }

    if (gatewayData.val_id !== validationId) {
        throw new SslCommerzVerificationError(
            "Payment validation ID mismatch",
            409
        );
    }

    const payments =
        await getCollection<PaymentDocument>("payments");

    const orders =
        await getCollection<OrderDocument>("orders");

    const payment = await payments.findOne({
        transactionId: gatewayData.tran_id,
        provider: "SSLCOMMERZ",
    });

    if (!payment) {
        throw new SslCommerzVerificationError(
            "Payment record not found",
            404
        );
    }

    if (
        payment.status !== "PENDING" &&
        payment.status !== "PAID"
    ) {
        throw new SslCommerzVerificationError(
            "Payment is not eligible for verification",
            409
        );
    }

    const order = await orders.findOne({
        _id: payment.orderId,
        userId: payment.userId,
    });

    if (!order) {
        throw new SslCommerzVerificationError(
            "Related order not found",
            404
        );
    }

    const gatewayAmountMinor = amountToMinor(
        gatewayData.amount
    );

    if (
        gatewayAmountMinor !== payment.amountMinor ||
        gatewayAmountMinor !== order.totalMinor ||
        payment.currency !== "BDT" ||
        order.currency !== "BDT"
    ) {
        throw new SslCommerzVerificationError(
            "Gateway amount or currency does not match the order",
            409
        );
    }

    const expectedValueB = payment.userId
        ? payment.userId.toString()
        : "guest";

    if (
        gatewayData.value_a !== order._id.toString() ||
        gatewayData.value_b !== expectedValueB
    ) {
        throw new SslCommerzVerificationError(
            "Gateway order reference mismatch",
            409
        );
    }

    return {
        valid: true,
        validationStatus: gatewayData.status,
        validationId: gatewayData.val_id,
        transactionId: gatewayData.tran_id,
        bankTransactionId: gatewayData.bank_tran_id ?? null,
        amountMinor: gatewayAmountMinor,
        currency: "BDT",
        riskLevel: gatewayData.risk_level,
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
        paymentId: payment._id.toString(),
        userId: expectedValueB,
        transactionDate: gatewayData.tran_date ?? null,
    };
}
