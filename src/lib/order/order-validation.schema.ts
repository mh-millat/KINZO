
import { z } from "zod";

const bangladeshPhoneSchema = z
  .string()
  .trim()
  .regex(
    /^(\+8801|8801|01)[3-9]\d{8}$/,
    "Invalid Bangladesh phone number"
  );

export const shippingAddressSchema = z.object({
  fullName: z.string().trim().min(2).max(150),

  phone: bangladeshPhoneSchema,

  addressLine1: z.string().trim().min(5).max(250),

  addressLine2: z
    .string()
    .trim()
    .max(250)
    .nullable()
    .optional(),

  area: z.string().trim().min(2).max(100),

  city: z.string().trim().min(2).max(100),

  district: z.string().trim().min(2).max(100),

  postalCode: z
    .string()
    .trim()
    .max(20)
    .nullable()
    .optional(),

  country: z.literal("Bangladesh"),
});

export const paymentMethodSchema = z.enum([
  "COD",
  "SSLCOMMERZ",
  "BKASH",
  "NAGAD",
  "ROCKET",
]);

const couponCodeSchema = z
  .string()
  .trim()
  .min(3)
  .max(50)
  .regex(/^[A-Z0-9_-]+$/i, "Invalid coupon code")
  .transform((value) => value.toUpperCase());

const guestOrderItemSchema = z.object({
  productId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid product ID"),
  variantId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid variant ID").nullable().optional(),
  quantity: z.number().int().min(1).max(20),
});

export const createOrderSchema = z.object({
  shippingAddress: shippingAddressSchema,

  paymentMethod: paymentMethodSchema,

  guestEmail: z.string().trim().email("Invalid email address").max(200).nullable().optional(),

  items: z.array(guestOrderItemSchema).min(1).max(50).optional(),

  couponCode: couponCodeSchema.nullable().optional(),

  customerNote: z
    .string()
    .trim()
    .max(1000)
    .nullable()
    .optional(),
});

export type ShippingAddressInput = z.infer<
  typeof shippingAddressSchema
>;

export type PaymentMethod = z.infer<
  typeof paymentMethodSchema
>;

export type CreateOrderInput = z.infer<
  typeof createOrderSchema
>;
