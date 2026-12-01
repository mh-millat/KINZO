
import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid ID");

export const addWishlistItemSchema = z.object({
  productId: objectIdSchema,
});

export type AddWishlistItemInput = z.infer<
  typeof addWishlistItemSchema
>;
