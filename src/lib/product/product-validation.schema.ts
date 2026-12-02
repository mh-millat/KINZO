
import { z } from "zod";
import { isValidProductImageUrl } from "./product-image-url";

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid ID");

const moneySchema = z
  .number()
  .int()
  .min(0)
  .max(2_147_483_647);

const imageSchema = z.object({
  imageUrl: z.string().url().max(2048),
  publicId: z.string().trim().min(1).max(500).optional(),
  altText: z.string().trim().max(250).nullable().optional(),
  sortOrder: z.number().int().min(0).default(0),
  isPrimary: z.boolean().default(false),
}).strict().superRefine((image, ctx) => {
  if (!isValidProductImageUrl(image.imageUrl, image.publicId)) {
    ctx.addIssue({ code: "custom", path: ["imageUrl"], message: "Use a valid HTTPS ImgBB direct image URL or verified Cloudinary image." });
  }
});


const existingImageSchema = z.object({
  id: objectIdSchema,
  altText: z.string().trim().max(250).nullable().optional(),
  sortOrder: z.number().int().min(0),
  isPrimary: z.boolean(),
}).strict();

const updateImageSchema = z.union([existingImageSchema, imageSchema]);
const variantSchema = z.object({
   sku: z.string().trim().min(2).max(100).toUpperCase(),
  variantName: z.string().trim().min(1).max(100),
  attributes: z.record(z.string(), z.unknown()).default({}),
  priceMinor: moneySchema,
  comparePriceMinor: moneySchema.nullable().optional(),
  isActive: z.boolean().default(true),
  availableQty: z.number().int().min(0).default(0),
});

export const createProductSchema = z
  .object({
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
    isFlashSale: z.boolean().default(false),

    seoTitle: z.string().trim().max(200).nullable().optional(),
    seoDescription: z.string().trim().max(500).nullable().optional(),

    images: z.array(imageSchema).max(20).default([]),
    variants: z.array(variantSchema).max(100).default([]),

    availableQty: z.number().int().min(0).default(0),
    lowStockAlertAt: z.number().int().min(0).default(5),
  })
  .strict()
  .superRefine((data, ctx) => {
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
      (image) => image.isPrimary,
    );

    if (data.images.length > 0 && primaryImages.length !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["images"],
        message: "Exactly one image must be marked as primary",
      });
    }

    const skuSet = new Set<string>();

    data.variants.forEach((variant, index) => {
      const normalizedSku = variant.sku.toLowerCase();

      if (skuSet.has(normalizedSku)) {
        ctx.addIssue({
          code: "custom",
          path: ["variants", index, "sku"],
          message: "Duplicate SKU found",
        });
      }

      skuSet.add(normalizedSku);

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

export const updateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(200).optional(),
    slug: z.string().trim().min(2).max(220).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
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
    isFlashSale: z.boolean().optional(),
    applyPriceToActiveVariants: z.boolean().optional(),

    seoTitle: z.string().trim().max(200).nullable().optional(),
    seoDescription: z.string().trim().max(500).nullable().optional(),

    images: z.array(updateImageSchema).max(20).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (Object.keys(data).length === 0) {
      ctx.addIssue({ code: "custom", message: "At least one field is required" });
    }

    if (data.images !== undefined) {
      const primaryCount = data.images.filter((image) => image.isPrimary).length;

      if (data.images.length > 0 && primaryCount !== 1) {
        ctx.addIssue({
          code: "custom",
          path: ["images"],
          message: "Exactly one image must be marked as primary",
        });
      }

      const ids = data.images.flatMap((image) => "id" in image ? [image.id] : []);

      if (new Set(ids).size !== ids.length) {
        ctx.addIssue({
          code: "custom",
          path: ["images"],
          message: "Duplicate existing image reference",
        });
      }
    }
  });
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;


