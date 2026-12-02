import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid Category ID");

export const sizeTypeSchema = z.enum(["NONE", "CLOTHING", "FOOTWEAR"]);

const sizesSchema = z.array(
  z.string().trim().min(1).max(20).transform((value) => value.toUpperCase())
).max(100).superRefine((sizes, ctx) => {
  if (new Set(sizes).size !== sizes.length) {
    ctx.addIssue({ code: "custom", message: "Duplicate sizes are not allowed" });
  }
});

function validateSizeConfiguration(
  data: { sizeType?: "NONE" | "CLOTHING" | "FOOTWEAR"; sizes?: string[] },
  ctx: z.RefinementCtx,
) {
  if (data.sizeType === "NONE" && data.sizes?.length) {
    ctx.addIssue({ code: "custom", path: ["sizes"], message: "NONE size type cannot contain sizes" });
  }

  if (data.sizeType === "FOOTWEAR" && data.sizes?.some((size) => !/^\d{1,3}$/.test(size))) {
    ctx.addIssue({ code: "custom", path: ["sizes"], message: "Footwear sizes must be numeric" });
  }

  if (data.sizeType && data.sizeType !== "NONE" && data.sizes !== undefined && data.sizes.length === 0) {
    ctx.addIssue({ code: "custom", path: ["sizes"], message: "Add at least one size" });
  }
}

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(1000).nullable().optional(),
  imageUrl: z.string().url().max(2048).nullable().optional(),
  imagePublicId: z.string().trim().max(255).nullable().optional(),
  bannerUrl: z.string().url().max(2048).nullable().optional(),
  bannerPublicId: z.string().trim().max(255).nullable().optional(),
  parentId: objectIdSchema.nullable().optional(),
  isActive: z.boolean().default(true),
  showInCollection: z.boolean().default(true),
  showOnHome: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
  sizeType: sizeTypeSchema.default("NONE"),
  sizes: sizesSchema.default([]),
}).strict().superRefine((data, ctx) => {
  validateSizeConfiguration(data, ctx);
  if (data.sizeType !== "NONE" && data.sizes.length === 0) {
    ctx.addIssue({ code: "custom", path: ["sizes"], message: "Add at least one size" });
  }
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  imageUrl: z.string().url().max(2048).nullable().optional(),
  imagePublicId: z.string().trim().max(255).nullable().optional(),
  bannerUrl: z.string().url().max(2048).nullable().optional(),
  bannerPublicId: z.string().trim().max(255).nullable().optional(),
  parentId: objectIdSchema.nullable().optional(),
  isActive: z.boolean().optional(),
  showInCollection: z.boolean().optional(),
  showOnHome: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
  sizeType: sizeTypeSchema.optional(),
  sizes: sizesSchema.optional(),
}).strict().superRefine((data, ctx) => {
  validateSizeConfiguration(data, ctx);
  if (data.sizeType && data.sizeType !== "NONE" && data.sizes !== undefined && data.sizes.length === 0) {
    ctx.addIssue({ code: "custom", path: ["sizes"], message: "Add at least one size" });
  }
  if (Object.keys(data).length === 0) {
    ctx.addIssue({ code: "custom", message: "At least one field is required" });
  }
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
