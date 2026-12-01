
import { z } from "zod";

const objectIdSchema = z
    .string()
    .regex(/^[a-f\d]{24}$/i, "Invalid ID");

export const inventoryAdjustmentSchema = z
    .object({
        variantId: objectIdSchema.nullable().optional(),

        adjustmentType: z.enum([
            "ADD",
            "REMOVE",
            "SET",
        ]),

        quantity: z
            .number()
            .int()
            .positive()
            .max(1_000_000),

        note: z
            .string()
            .trim()
            .max(500)
            .nullable()
            .optional(),
    })
    .strict()
    .superRefine((data, context) => {
        if (
            data.adjustmentType === "REMOVE" &&
            data.quantity <= 0
        ) {
            context.addIssue({
                code: "custom",
                path: ["quantity"],
                message: "Removal quantity must be positive",
            });
        }
    });

export type InventoryAdjustmentInput = z.infer<
    typeof inventoryAdjustmentSchema
>;
