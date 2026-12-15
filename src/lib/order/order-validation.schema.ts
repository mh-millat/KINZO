
import { z } from "zod";
import { BANGLADESH_DIVISIONS } from "@/lib/shipping/bangladesh-divisions";

const bangladeshPhoneSchema = z
  .string()
  .trim()
  .regex(
    /^(\+8801|8801|01)[3-9]\d{8}$/,
    "Invalid Bangladesh phone number"
  );

const rawShippingAddressSchema = z.object({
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

  // `district` remains accepted for older integrations (including KinzoBot).
  // New checkout requests send `division`; both are normalized below.
  division: z.enum(BANGLADESH_DIVISIONS).optional(),
  district: z.enum(BANGLADESH_DIVISIONS).optional(),

  postalCode: z
    .string()
    .trim()
    .max(20)
    .nullable()
    .optional(),

  country: z.literal("Bangladesh"),
}).superRefine((address, ctx) => {
  if (!address.division && !address.district) {
    ctx.addIssue({ code: "custom", path: ["division"], message: "Select a Bangladesh division" });
  }
  if (address.division && address.district && address.division !== address.district) {
    ctx.addIssue({ code: "custom", path: ["division"], message: "Division values do not match" });
  }
}).transform((address) => {
  const division = address.division ?? address.district!;
  const { district: _legacyDistrict, ...canonicalAddress } = address;
  return { ...canonicalAddress, division };
});

export const shippingAddressSchema = rawShippingAddressSchema;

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
  couponCodes: z.array(couponCodeSchema).min(1).max(50).optional(),

  customerNote: z
    .string()
    .trim()
    .max(1000)
    .nullable()
    .optional(),
}).superRefine((data, ctx) => {
  if (data.paymentMethod !== "COD") {
    ctx.addIssue({ code: "custom", path: ["paymentMethod"], message: "Online payment is coming soon. Please select Cash on Delivery." });
  }
  const codes = data.couponCodes ?? (data.couponCode ? [data.couponCode] : []);
  if (new Set(codes).size !== codes.length) {
    ctx.addIssue({ code: "custom", path: ["couponCodes"], message: "Duplicate coupon codes are not allowed" });
  }
  if (data.couponCode && data.couponCodes?.length) {
    ctx.addIssue({ code: "custom", path: ["couponCodes"], message: "Use couponCodes instead of combining couponCode and couponCodes" });
  }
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
