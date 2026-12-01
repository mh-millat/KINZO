
import { z } from "zod";

export const createDeliveryAreaSchema = z.object({
  district: z.string().trim().min(2).max(100),
  area: z.string().trim().min(2).max(100),
  isActive: z.boolean(),
});

export const updateDeliveryAreaSchema = z
  .object({
    district: z.string().trim().min(2).max(100).optional(),
    area: z.string().trim().min(2).max(100).optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export type CreateDeliveryAreaInput = z.infer<
  typeof createDeliveryAreaSchema
>;

export type UpdateDeliveryAreaInput = z.infer<
  typeof updateDeliveryAreaSchema
>;
