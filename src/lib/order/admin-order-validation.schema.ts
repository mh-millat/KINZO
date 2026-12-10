import { z } from "zod";

const orderStatusSchema = z.enum([
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
]);

const dateSchema = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
    .refine((value) => {
        const date = new Date(`${value}T00:00:00.000Z`);
        return !Number.isNaN(date.getTime()) &&
            date.toISOString().slice(0, 10) === value;
    }, "Invalid calendar date");

export const adminOrderListSchema = z.object({
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).optional(),
    view: z.enum(["ALL", "UNCONFIRMED", "CONFIRMED"]).optional(),
    status: orderStatusSchema.optional(),
    paymentStatus: z.enum(["PENDING", "PAID", "FAILED"]).optional(),
    paymentMethod: z.enum(["COD", "BKASH", "NAGAD", "ROCKET"]).optional(),
    fromDate: dateSchema.optional(),
    toDate: dateSchema.optional(),
}).strict().superRefine((data, context) => {
    if (data.fromDate && data.toDate && data.fromDate > data.toDate) {
        context.addIssue({
            code: "custom",
            path: ["toDate"],
            message: "End date cannot be earlier than start date",
        });
    }
});

export const adminOrderUpdateSchema = z.object({
    status: orderStatusSchema.optional(),
    adminNote: z.string().trim().max(2000).nullable().optional(),
    courierName: z.string().trim().min(1).max(100).optional(),
    trackingNumber: z.string().trim().max(100).nullable().optional(),
    trackingUrl: z.string().url().refine(
        (value) => value.startsWith("https://"),
        "Tracking URL must use HTTPS"
    ).nullable().optional(),
}).strict().superRefine((data, context) => {
    if (
        data.status === "SHIPPED" &&
        !data.courierName
    ) {
        context.addIssue({
            code: "custom",
            path: ["courierName"],
            message: "Courier name is required when shipping an order",
        });
    }

    if (
        data.status === undefined &&
        data.adminNote === undefined &&
        data.courierName === undefined &&
        data.trackingNumber === undefined &&
        data.trackingUrl === undefined
    ) {
        context.addIssue({
            code: "custom",
            message: "At least one update field is required",
        });
    }

    if (
        data.status !== "SHIPPED" &&
        (
            data.courierName !== undefined ||
            data.trackingNumber !== undefined ||
            data.trackingUrl !== undefined
        )
    ) {
        context.addIssue({
            code: "custom",
            message: "Shipment details can only be submitted with SHIPPED status",
        });
    }
});

export type AdminOrderListInput = z.infer<typeof adminOrderListSchema>;
export type AdminOrderUpdateInput = z.infer<typeof adminOrderUpdateSchema>;
