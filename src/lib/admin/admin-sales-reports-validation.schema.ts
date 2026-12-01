import { z } from "zod";

const MAX_CUSTOM_RANGE_DAYS = 366;

const dateSchema = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
    .refine((value) => {
        const date = new Date(`${value}T00:00:00.000Z`);
        return !Number.isNaN(date.getTime()) &&
            date.toISOString().slice(0, 10) === value;
    }, "Invalid calendar date");

export const adminSalesReportFilterSchema = z.object({
    range: z.enum(["today", "7d", "30d", "custom"]).default("30d"),
    fromDate: dateSchema.optional(),
    toDate: dateSchema.optional(),
}).strict().superRefine((data, context) => {
    if (data.range === "custom" && (!data.fromDate || !data.toDate)) {
        context.addIssue({
            code: "custom",
            path: ["fromDate"],
            message: "Both start and end dates are required for a custom range",
        });
    }

    if (data.fromDate && data.toDate) {
        if (data.fromDate > data.toDate) {
            context.addIssue({
                code: "custom",
                path: ["toDate"],
                message: "End date cannot be earlier than start date",
            });
        } else {
            const fromMs = Date.parse(`${data.fromDate}T00:00:00.000Z`);
            const toMs = Date.parse(`${data.toDate}T00:00:00.000Z`);
            const spanDays = Math.floor((toMs - fromMs) / (24 * 60 * 60 * 1000)) + 1;

            if (spanDays > MAX_CUSTOM_RANGE_DAYS) {
                context.addIssue({
                    code: "custom",
                    path: ["toDate"],
                    message: `Custom date range cannot exceed ${MAX_CUSTOM_RANGE_DAYS} days`,
                });
            }
        }
    }

    if (data.range !== "custom" && (data.fromDate || data.toDate)) {
        context.addIssue({
            code: "custom",
            message: "Custom dates are only allowed with the custom range",
        });
    }
});

export type AdminSalesReportFilter = z.infer<
    typeof adminSalesReportFilterSchema
>;
