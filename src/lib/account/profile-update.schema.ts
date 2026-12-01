
import { z } from "zod";

export const profileUpdateSchema = z
  .object({
    firstName: z.string().trim().min(1).max(80).optional(),

    lastName: z.string().trim().max(80).nullable().optional(),

    phone: z.string().trim().min(7).max(20).nullable().optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one profile field is required"
  );

export type ProfileUpdateInput = z.infer<
  typeof profileUpdateSchema
>;
