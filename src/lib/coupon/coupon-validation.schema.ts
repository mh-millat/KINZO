import { z } from "zod";

const couponCodeSchema = z
  .string()
  .trim()
  .min(3)
  .max(50)
  .regex(/^[A-Z0-9_-]+$/i, "Invalid coupon code")
  .transform((value) => value.toUpperCase());

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid Object ID");

const scopeSchema = z.enum(["CATEGORY", "GLOBAL", "PRODUCT"]);

const discountTypeSchema = z.enum(["PERCENTAGE", "FIXED"]);

const discountValueSchema = z.number().int().positive().safe();

const moneyMinorSchema = z.number().int().nonnegative().safe();

const maximumDiscountMinorSchema = z
  .number()
  .int()
  .positive()
  .safe()
  .nullable();

const optionalPositiveLimitSchema = z
  .number()
  .int()
  .positive()
  .safe()
  .nullable();

const productIdsSchema = z.array(objectIdSchema).min(1).max(500);

function validateCouponRules(
  data: {
    scope?: "CATEGORY" | "GLOBAL" | "PRODUCT";
    categoryId?: string | null;
    productIds?: string[];
    discountType?: "PERCENTAGE" | "FIXED";
    discountValue?: number;
    maximumDiscountMinor?: number | null;
  },
  ctx: z.RefinementCtx
) {
  if (data.scope === "CATEGORY" && !data.categoryId) {
    ctx.addIssue({
      code: "custom",
      path: ["categoryId"],
      message: "Please select a category for this coupon",
    });
  }

  if (data.scope === "CATEGORY" && data.productIds?.length) {
    ctx.addIssue({
      code: "custom",
      path: ["productIds"],
      message: "Category coupons cannot have product selections",
    });
  }

  if (data.scope === "GLOBAL") {
    if (data.categoryId != null) {
      ctx.addIssue({
        code: "custom",
        path: ["categoryId"],
        message: "Global coupons cannot have a category",
      });
    }

    if (data.productIds?.length) {
      ctx.addIssue({
        code: "custom",
        path: ["productIds"],
        message: "Global coupons cannot have product selections",
      });
    }
  }

  if (data.scope === "PRODUCT") {
    if (data.categoryId != null) {
      ctx.addIssue({
        code: "custom",
        path: ["categoryId"],
        message: "Product coupons cannot have a category",
      });
    }

    if (!data.productIds?.length) {
      ctx.addIssue({
        code: "custom",
        path: ["productIds"],
        message: "Please select at least one product",
      });
    }
  }

  if (
    data.discountType === "PERCENTAGE" &&
    data.discountValue !== undefined &&
    (data.discountValue < 1 || data.discountValue > 100)
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["discountValue"],
      message: "Percentage discount must be between 1 and 100",
    });
  }

  if (
    data.discountType === "FIXED" &&
    data.maximumDiscountMinor != null
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["maximumDiscountMinor"],
      message: "Fixed discounts cannot have a maximum discount limit",
    });
  }
}

export const createCouponSchema = z
  .object({
    code: couponCodeSchema,
    description: z.string().trim().max(500).nullable().optional(),

    scope: scopeSchema,
    categoryId: objectIdSchema.nullable().optional(),
    productIds: productIdsSchema.optional(),

    discountType: discountTypeSchema,
    discountValue: discountValueSchema,

    minimumOrderMinor: moneyMinorSchema,
    maximumDiscountMinor: maximumDiscountMinorSchema.optional(),

    usageLimit: optionalPositiveLimitSchema.optional(),
    perUserLimit: z.number().int().positive().safe(),

    startsAt: z.coerce.date(),
    expiresAt: z.coerce.date(),

    isActive: z.boolean(),
  })
  .strict()
  .refine(
    (data) => data.expiresAt > data.startsAt,
    {
      message: "Expiry date must be after start date",
      path: ["expiresAt"],
    }
  )
  .superRefine(validateCouponRules);

export const updateCouponSchema = z
  .object({
    code: couponCodeSchema.optional(),
    description: z.string().trim().max(500).nullable().optional(),

    scope: scopeSchema.optional(),
    categoryId: objectIdSchema.nullable().optional(),
    productIds: productIdsSchema.optional(),

    discountType: discountTypeSchema.optional(),
    discountValue: discountValueSchema.optional(),

    minimumOrderMinor: moneyMinorSchema.optional(),
    maximumDiscountMinor: maximumDiscountMinorSchema.optional(),

    usageLimit: optionalPositiveLimitSchema.optional(),
    perUserLimit: z.number().int().positive().safe().optional(),

    startsAt: z.coerce.date().optional(),
    expiresAt: z.coerce.date().optional(),

    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  )
  .refine(
    (data) =>
      data.startsAt === undefined ||
      data.expiresAt === undefined ||
      data.expiresAt > data.startsAt,
    {
      message: "Expiry date must be after start date",
      path: ["expiresAt"],
    }
  );

export type CreateCouponInput = z.infer<typeof createCouponSchema>;

export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;

export const applyCouponSchema = z
  .object({
    code: couponCodeSchema.optional(),
    codes: z.array(couponCodeSchema).min(1).max(50).optional(),
    items: z.array(z.object({
      productId: objectIdSchema,
      variantId: objectIdSchema.nullable().optional(),
      quantity: z.number().int().min(1).max(20),
    }).strict()).min(1).max(50).optional(),
    allowPartial: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Boolean(data.code) !== Boolean(data.codes?.length), "Provide either code or codes")
  .refine((data) => !data.codes || new Set(data.codes).size === data.codes.length, "Duplicate coupon codes are not allowed");

export type ApplyCouponInput = z.infer<typeof applyCouponSchema>;
