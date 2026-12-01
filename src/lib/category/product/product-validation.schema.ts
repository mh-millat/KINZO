
import { z } from "zod";

const objectIdSchema = z
    .string()
    .regex(/^[a-f\d]{24}$/i, "Invalid ID");

const moneySchema = z
    .number()
    .int()
    .min(0)
    .max(2_147_483_647);

const imageSchema = z.object({
    imageUrl: z.string().url(),
    altText: z.string().trim().max(250).nullable().optional(),
    sortOrder: z.number().int().min(0).default(0),
    isPrimary: z.boolean().default(false),
});

const variantSchema = z.object({
    sku: z.string().trim().min(2).max(100),
    variantName: z.string().trim().min(1).max(100),
    attributes: z.record(z.string(), z.unknown()).default({}),
    priceMinor: moneySchema,
    comparePriceMinor: moneySchema.nullable().optional(),
    isActive: z.boolean().default(true),
    availableQty: z.number().int().min(0).default(0),
});

export const createProductSchema = z.object({
    name: z.string().trim().min(2).max(200),
    slug: z
        .string()
        .trim()
        .min(2)
        .max(220)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    description: z.string().trim().min(1).max(10000),
    shortDescription: z.string().trim().max(500).nullable().optional(),

    categoryId: objectIdSchema,
    brandId: objectIdSchema.nullable().optional(),

    basePriceMinor: moneySchema,
    comparePriceMinor: moneySchema.nullable().optional(),
    currency: z.literal("BDT").default("BDT"),

    status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),

    isFeatured: z.boolean().default(false),
    isTopSelling: z.boolean().default(false),
    isNewArrival: z.boolean().default(false),

    seoTitle: z.string().trim().max(200).nullable().optional(),
    seoDescription: z.string().trim().max(500).nullable().optional(),

    images: z.array(imageSchema).max(20).default([]),
    variants: z.array(variantSchema).max(100).default([]),

    availableQty: z.number().int().min(0).default(0),
    lowStockAlertAt: z.number().int().min(0).default(5),
}).strict().superRefine((data, ctx) => {
    if (
        data.comparePriceMinor !== null &&
        data.comparePriceMinor !== undefined &&
        data.comparePriceMinor <= data.basePriceMinor
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["comparePriceMinor"],
            message: "Compare price must be greater than base price",
        });
    }

    const primaryImages = data.images.filter(
        (image) => image.isPrimary
    );

    if (data.images.length > 0 && primaryImages.length !== 1) {
        ctx.addIssue({
            code: "custom",
            path: ["images"],
            message: "Exactly one primary image is required",
        });
    }

    const skus = data.variants.map((variant) =>
        variant.sku.toLowerCase()
    );

    if (new Set(skus).size !== skus.length) {
        ctx.addIssue({
            code: "custom",
            path: ["variants"],
            message: "Variant SKUs must be unique",
        });
    }

    data.variants.forEach((variant, index) => {
        if (
            variant.comparePriceMinor !== null &&
            variant.comparePriceMinor !== undefined &&
            variant.comparePriceMinor <= variant.priceMinor
        ) {
            ctx.addIssue({
                code: "custom",
                path: ["variants", index, "comparePriceMinor"],
                message: "Variant compare price must be greater than variant price",
            });
        }
    });
});

export const updateProductSchema = z.object({
    name: z.string().trim().min(2).max(200).optional(),
    slug: z
        .string()
        .trim()
        .min(2)
        .max(220)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        .optional(),
    description: z.string().trim().min(1).max(10000).optional(),
    shortDescription: z.string().trim().max(500).nullable().optional(),

    categoryId: objectIdSchema.optional(),
    brandId: objectIdSchema.nullable().optional(),

    basePriceMinor: moneySchema.optional(),
    comparePriceMinor: moneySchema.nullable().optional(),

    status: z.enum(["DRAFT", "PUBLISHED"]).optional(),

    isFeatured: z.boolean().optional(),
    isTopSelling: z.boolean().optional(),
    isNewArrival: z.boolean().optional(),

    seoTitle: z.string().trim().max(200).nullable().optional(),
    seoDescription: z.string().trim().max(500).nullable().optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
);

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
