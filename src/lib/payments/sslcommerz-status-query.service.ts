
import "server-only";

import { ObjectId, type Document } from "mongodb";

import { getCollection } from "@/lib/database";
import { getSslCommerzConfig } from "./sslcommerz.config";

type PaymentDocument = Document & {
    _id: ObjectId;
    orderId: ObjectId;
    userId: ObjectId | null;
    provider: string;
    providerReference?: string | null;
    transactionId?: string | null;
    amountMinor: number;
    currency: string;
    status: string;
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

type GatewayTransaction = {
    status?: string;
    tran_id?: string;
    amount?: string | number;
    currency_type?: string;
    value_a?: string;
    value_b?: string;
    bank_tran_id?: string;
    val_id?: string;
};

type TransactionQueryResponse = {
    APIConnect?: string;
    no_of_trans_found?: number | string;
    element?: GatewayTransaction[];
};

export class SslCommerzStatusQueryError extends Error {
    constructor(
        message: string,
        public statusCode = 409
    ) {
        super(message);
        this.name = "SslCommerzStatusQueryError";
    }
}

function amountToMinor(amount: string | number): number {
    const normalized = String(amount);

    if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
        throw new SslCommerzStatusQueryError(
            "Invalid gateway transaction amount"
        );
    }

    const [whole, fraction = ""] = normalized.split(".");

    const minor =
        Number(whole) * 100 +
        Number(fraction.padEnd(2, "0"));

    if (!Number.isSafeInteger(minor)) {
        throw new SslCommerzStatusQueryError(
            "Invalid gateway transaction amount"
        );
    }

    return minor;
}

export async function querySslCommerzTransactionStatus(
    transactionId: string
) {
    if (
        typeof transactionId !== "string" ||
        !/^KZP-\d{13}-[A-F0-9]{10}$/.test(transactionId)
    ) {
        throw new SslCommerzStatusQueryError(
            "Invalid payment transaction ID",
            400
        );
    }

    const config = getSslCommerzConfig();

    const queryUrl = new URL(config.transactionQueryApiUrl);

    queryUrl.search = new URLSearchParams({
        tran_id: transactionId,
        store_id: config.storeId,
        store_passwd: config.storePassword,
        format: "json",
    }).toString();

    let response: Response;

    try {
        response = await fetch(queryUrl, {
            method: "GET",
            cache: "no-store",
        });
    } catch {
        throw new SslCommerzStatusQueryError(
            "Unable to connect to SSLCOMMERZ",
            502
        );
    }

    if (!response.ok) {
        throw new SslCommerzStatusQueryError(
            "SSLCOMMERZ transaction query failed",
            502
        );
    }

    let gatewayData: TransactionQueryResponse;

    try {
        gatewayData = await response.json();
    } catch {
        throw new SslCommerzStatusQueryError(
            "Invalid SSLCOMMERZ transaction response",
            502
        );
    }

    if (gatewayData.APIConnect !== "DONE") {
        throw new SslCommerzStatusQueryError(
            "SSLCOMMERZ transaction query authentication failed",
            502
        );
    }

    const elements = gatewayData.element;
    const reportedCount = Number(gatewayData.no_of_trans_found);

    if (
        !Array.isArray(elements) ||
        elements.length === 0 ||
        !Number.isSafeInteger(reportedCount) ||
        reportedCount !== elements.length
    ) {
        throw new SslCommerzStatusQueryError(
            "Gateway transaction history is missing or incomplete"
        );
    }

    const payments =
        await getCollection<PaymentDocument>("payments");

    const matchingPayments = await payments
        .find({
            provider: "SSLCOMMERZ",
            transactionId,
        })
        .limit(2)
        .toArray();

    if (matchingPayments.length !== 1) {
        throw new SslCommerzStatusQueryError(
            "Unique payment record not found",
            404
        );
    }

    const payment = matchingPayments[0];

    if (
        payment.status !== "PENDING" &&
        payment.status !== "PAID" &&
        payment.status !== "FAILED"
    ) {
        throw new SslCommerzStatusQueryError(
            "Payment is not eligible for status verification"
        );
    }

    if (!payment.transactionId || payment.transactionId !== transactionId) {
        throw new SslCommerzStatusQueryError(
            "Local payment transaction ID mismatch"
        );
    }

    const sessionKey = payment.providerReference;

    if (
        typeof sessionKey !== "string" ||
        !/^[a-zA-Z0-9]{5,50}$/.test(sessionKey)
    ) {
        throw new SslCommerzStatusQueryError(
            "Payment session reference is missing"
        );
    }

    const orders =
        await getCollection<OrderDocument>("orders");

    const order = await orders.findOne({
        _id: payment.orderId,
        userId: payment.userId,
    });

    if (!order) {
        throw new SslCommerzStatusQueryError(
            "Related order not found",
            404
        );
    }

    if (
        payment.currency !== "BDT" ||
        order.currency !== "BDT" ||
        payment.amountMinor !== order.totalMinor
    ) {
        throw new SslCommerzStatusQueryError(
            "Local payment amount or currency mismatch"
        );
    }

    let hasSuccessfulAttempt = false;
    let hasPendingAttempt = false;
    let bankTransactionId: string | null = null;
    let validationId: string | null = null;

    const expectedValueB = payment.userId
        ? payment.userId.toString()
        : "guest";

    for (const attempt of elements) {
        if (
            attempt.tran_id !== transactionId ||
            !attempt.amount ||
            attempt.currency_type !== "BDT" ||
            attempt.value_a !== order._id.toString() ||
            attempt.value_b !== expectedValueB
        ) {
            throw new SslCommerzStatusQueryError(
                "Gateway transaction details do not match the order"
            );
        }

        const gatewayAmountMinor = amountToMinor(attempt.amount);

        if (gatewayAmountMinor !== payment.amountMinor) {
            throw new SslCommerzStatusQueryError(
                "Gateway payment amount mismatch"
            );
        }

        if (
            attempt.status === "VALID" ||
            attempt.status === "VALIDATED"
        ) {
            hasSuccessfulAttempt = true;

            bankTransactionId =
                attempt.bank_tran_id ?? bankTransactionId;

            validationId =
                attempt.val_id ?? validationId;

            continue;
        }

        if (attempt.status === "PENDING") {
            hasPendingAttempt = true;
            continue;
        }

        if (attempt.status !== "FAILED") {
            throw new SslCommerzStatusQueryError(
                "Unknown gateway transaction status"
            );
        }
    }

    const status = hasSuccessfulAttempt
        ? "VALIDATED"
        : hasPendingAttempt
            ? "PENDING"
            : "FAILED";

    return {
        status,
        paymentId: payment._id.toString(),
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
        userId: expectedValueB,
        sessionKey,
        transactionId,
        amountMinor: payment.amountMinor,
        currency: "BDT",
        bankTransactionId,
        validationId,
    };
}
