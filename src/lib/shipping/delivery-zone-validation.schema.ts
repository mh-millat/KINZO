
import { z } from "zod";

const areaSchema = z.preprocess(
  (value) => {
    if (value === "" || value === undefined) {
      return null;
    }

    return value;
  },
  z.string().trim().min(2).max(100).nullable()
);

export const createDeliveryZoneSchema = z.object({
  zoneName: z.string().trim().min(2).max(100),

  district: z.string().trim().min(2).max(100),

  area: areaSchema,

  chargeMinor: z.number().int().nonnegative().safe(),

  isActive: z.boolean(),
});

export const updateDeliveryZoneSchema = z
  .object({
    zoneName: z.string().trim().min(2).max(100).optional(),

    district: z.string().trim().min(2).max(100).optional(),

    area: areaSchema.optional(),

    chargeMinor: z.number().int().nonnegative().safe().optional(),

    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export type CreateDeliveryZoneInput = z.infer<
  typeof createDeliveryZoneSchema
>;

export type UpdateDeliveryZoneInput = z.infer<
  typeof updateDeliveryZoneSchema
>;
