import { z } from "zod";

const dateSchema = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
    .refine((value) => {
        const date = new Date(`${value}T00:00:00.000Z`);
        return !Number.isNaN(date.getTime()) &&
            date.toISOString().slice(0, 10) === value;
    }, "Invalid calendar date");

export const adminCustomerListSchema = z.object({
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).optional(),
    role: z.enum(["MEMBER", "ADMIN", "OWNER"]).optional(),
    status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
    verification: z.enum(["VERIFIED", "UNVERIFIED"]).optional(),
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

export const adminCustomerStatusSchema = z.object({
    status: z.enum(["ACTIVE", "SUSPENDED"]),
    reason: z.string().trim().min(5).max(500).optional(),
}).strict().superRefine((data, context) => {
    if (data.status === "SUSPENDED" && !data.reason) {
        context.addIssue({
            code: "custom",
            path: ["reason"],
            message: "A reason is required to suspend a customer",
        });
    }

    if (data.status === "ACTIVE" && data.reason !== undefined) {
        context.addIssue({
            code: "custom",
            path: ["reason"],
            message: "A reason is not accepted when reactivating a customer",
        });
    }
});

export type AdminCustomerListInput = z.infer<typeof adminCustomerListSchema>;
export type AdminCustomerStatusInput = z.infer<typeof adminCustomerStatusSchema>;
