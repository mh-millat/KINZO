
import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid ID");

const moneySchema = z
  .number()
  .int()
  .min(0)
  .max(2_147_483_647);

export const createProductVariantSchema = z
  .object({
    sku: z.string().trim().min(2).max(100).toUpperCase(),

    variantName: z.string().trim().min(1).max(100),

    attributes: z
      .record(z.string(), z.unknown())
      .default({}),

    priceMinor: moneySchema,

    comparePriceMinor: moneySchema.nullable().optional(),

    isActive: z.boolean().default(true),

    availableQty: z.number().int().min(0).default(0),

    lowStockAlertAt: z.number().int().min(0).default(5),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.comparePriceMinor !== null &&
      data.comparePriceMinor !== undefined &&
      data.comparePriceMinor <= data.priceMinor
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["comparePriceMinor"],
        message: "Compare price must be greater than variant price",
      });
    }
  });

export const updateProductVariantSchema = z
  .object({
    sku: z.string().trim().min(2).max(100).toUpperCase().optional(),

    variantName: z.string().trim().min(1).max(100).optional(),

    attributes: z.record(z.string(), z.unknown()).optional(),

    priceMinor: moneySchema.optional(),

    comparePriceMinor: moneySchema.nullable().optional(),

    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required",
  );

export type CreateProductVariantInput = z.infer<
  typeof createProductVariantSchema
>;

export type UpdateProductVariantInput = z.infer<
  typeof updateProductVariantSchema
>;

export const productVariantParamsSchema = z.object({
  productId: objectIdSchema,
  variantId: objectIdSchema,
});
