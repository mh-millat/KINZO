
import { z } from "zod";

const httpsLogoUrlSchema = z
  .string()
  .trim()
  .url("Invalid logo URL")
  .max(2048)
  .refine(
    (value) => value.startsWith("https://"),
    "Logo URL must use https://"
  );

export const createBrandSchema = z
  .object({
    name: z.string().trim().min(2).max(100),

    slug: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),

    logoUrl: httpsLogoUrlSchema.nullable().optional(),

    description: z.string().trim().max(1000).nullable().optional(),

    isActive: z.boolean().default(true),
  })
  .strict();

export const updateBrandSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),

    slug: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),

    logoUrl: httpsLogoUrlSchema.nullable().optional(),

    description: z.string().trim().max(1000).nullable().optional(),

    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export type CreateBrandInput = z.infer<
  typeof createBrandSchema
>;

export type UpdateBrandInput = z.infer<
  typeof updateBrandSchema
>;
