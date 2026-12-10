import "server-only";

import { ObjectId, type Document } from "mongodb";

import { getCollection } from "@/lib/database";
import { env } from "@/lib/config/env";
import { getSslCommerzConfig } from "./sslcommerz.config";

type OrderDocument = Document & {
    _id: ObjectId;
    userId: ObjectId | null;
    orderNumber: string;
    totalMinor: number;
    currency: string;
    shippingAddressSnapshot: {
        fullName: string;
        phone: string;
        addressLine1: string;
        addressLine2?: string | null;
        area: string;
        city: string;
        district: string;
        postalCode?: string | null;
        country: string;
    };
};

type UserDocument = Document & {
    _id: ObjectId;
    email: string;
};

type PaymentDocument = Document & {
    _id: ObjectId;
    orderId: ObjectId;
    userId: ObjectId | null;
    provider: string;
    paymentMethod: string;
    amountMinor: number;
    status: string;
    transactionId?: string | null;
};

type SslCommerzSessionResponse = {
    status?: string;
    failedreason?: string;
    sessionkey?: string;
    GatewayPageURL?: string;
};

export class SslCommerzError extends Error {
    constructor(
        message: string,
        public statusCode = 502
    ) {
        super(message);
        this.name = "SslCommerzError";
    }
}

export async function createSslCommerzSession(
    orderId: string,
    userId: string | null
) {
    if (
        !ObjectId.isValid(orderId) ||
        (userId !== null && !ObjectId.isValid(userId))
    ) {
        throw new SslCommerzError(
            "Invalid order information",
            400
        );
    }

    const orderObjectId = new ObjectId(orderId);
    const userObjectId = userId ? new ObjectId(userId) : null;

    const orders =
        await getCollection<OrderDocument>("orders");

    const payments =
        await getCollection<PaymentDocument>("payments");

    const users =
        await getCollection<UserDocument>("users");

    const order = await orders.findOne({
        _id: orderObjectId,
        userId: userObjectId,
    });

    if (!order) {
        throw new SslCommerzError(
            "Order not found",
            404
        );
    }

    if (order.currency !== "BDT") {
        throw new SslCommerzError(
            "Unsupported order currency",
            400
        );
    }

    if (
        !Number.isSafeInteger(order.totalMinor) ||
        order.totalMinor < 1000 ||
        order.totalMinor > 50_000_000
    ) {
        throw new SslCommerzError(
            "Order amount must be between ৳10 and ৳500,000",
            400
        );
    }

    const payment = await payments.findOne({
        orderId: orderObjectId,
        userId: userObjectId,
        provider: "SSLCOMMERZ",
        status: "PENDING",
    });

    if (!payment) {
        throw new SslCommerzError(
            "Pending online payment not found",
            404
        );
    }

    if (
        payment.amountMinor !== order.totalMinor ||
        payment.paymentMethod === "COD"
    ) {
        throw new SslCommerzError(
            "Payment information does not match the order",
            409
        );
    }

    const user = userObjectId
        ? await users.findOne({
            _id: userObjectId,
        })
        : null;

    const customerEmail =
        user?.email ??
        (typeof order.guestEmail === "string" && order.guestEmail.trim()
            ? order.guestEmail.trim()
            : "guest@kinzo.local");

    const address = order.shippingAddressSnapshot;
    const config = getSslCommerzConfig();

    const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");

    if (!payment.transactionId) {
        throw new SslCommerzError(
            "Payment transaction ID is missing",
            409
        );
    }

    const transactionId = payment.transactionId;

    const amount = (order.totalMinor / 100).toFixed(2);

    const formData = new URLSearchParams({
        store_id: config.storeId,
        store_passwd: config.storePassword,
        total_amount: amount,
        currency: "BDT",
        tran_id: transactionId,

        success_url: `${appUrl}/api/payments/sslcommerz/success`,
        fail_url: `${appUrl}/api/payments/sslcommerz/fail`,
        cancel_url: `${appUrl}/api/payments/sslcommerz/cancel`,
        ipn_url: `${appUrl}/api/payments/sslcommerz/ipn`,

        cus_name: address.fullName.slice(0, 50),
        cus_email: customerEmail.slice(0, 50),
        cus_add1: address.addressLine1.slice(0, 50),
        cus_add2: (address.addressLine2 || address.area).slice(0, 50),
        cus_city: address.city.slice(0, 50),
        cus_state: address.district.slice(0, 50),
        cus_postcode: (address.postalCode || "0000").slice(0, 30),
        cus_country: "Bangladesh",
        cus_phone: address.phone.slice(0, 20),

        shipping_method: "Courier",
        product_name: `KINZO Order ${order.orderNumber}`,
        product_category: "Ecommerce",
        product_profile: "physical-goods",

        value_a: order._id.toString(),
        value_b: userObjectId ? userObjectId.toString() : "guest",
    });

    let response: Response;

    try {
        response = await fetch(config.sessionApiUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
            },
            body: formData.toString(),
            cache: "no-store",
        });
    } catch {
        throw new SslCommerzError(
            "Unable to connect to payment gateway"
        );
    }

    if (!response.ok) {
        throw new SslCommerzError(
            "Payment gateway request failed"
        );
    }

    let gatewayData: SslCommerzSessionResponse;

    try {
        gatewayData = await response.json();
    } catch {
        throw new SslCommerzError(
            "Invalid payment gateway response"
        );
    }

    if (
        gatewayData.status !== "SUCCESS" ||
        !gatewayData.sessionkey ||
        !gatewayData.GatewayPageURL
    ) {
        throw new SslCommerzError(
            gatewayData.failedreason ||
            "Unable to initialize payment"
        );
    }

    let gatewayUrl: URL;

    try {
        gatewayUrl = new URL(gatewayData.GatewayPageURL);
    } catch {
        throw new SslCommerzError(
            "Invalid payment gateway URL"
        );
    }

    const expectedGatewayHost = config.isLive
        ? "securepay.sslcommerz.com"
        : "sandbox.sslcommerz.com";

    if (
        gatewayUrl.protocol !== "https:" ||
        gatewayUrl.hostname !== expectedGatewayHost
    ) {
        throw new SslCommerzError(
            "Untrusted payment gateway URL"
        );
    }

    const updateResult = await payments.updateOne(
        {
            _id: payment._id,
            status: "PENDING",
            amountMinor: order.totalMinor,
        },
        {
            $set: {
                transactionId,
                providerReference: gatewayData.sessionkey,
                updatedAt: new Date(),
            },
        }
    );

    if (updateResult.modifiedCount !== 1) {
        throw new SslCommerzError(
            "Unable to save payment session",
            409
        );
    }

    return {
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
        paymentStatus: "PENDING",
        gatewayUrl: gatewayData.GatewayPageURL,
    };
}
