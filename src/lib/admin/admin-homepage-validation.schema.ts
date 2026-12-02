import { z } from "zod";

const safeCtaUrl = z.string()
  .trim()
  .max(500)
  .refine(
    (value) => value.startsWith("/") && !value.startsWith("//") && !value.includes("\\"),
    "CTA URL must be a safe internal path.",
  );

export const homepageBannerSchema = z.object({
  title: z.string().trim().min(1).max(100),
  subtitle: z.string().trim().max(250).default(""),
  imageUrl: z.string().url().max(2048),
  imagePublicId: z.string().trim().min(1).max(255),
  imageAlt: z.string().trim().min(1).max(150),
  ctaLabel: z.string().trim().max(40).default(""),
  ctaUrl: safeCtaUrl.default("/products"),
  placement: z.enum(["HERO", "MID_PAGE"]).default("HERO"),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(10000).default(0),
}).strict();

export const updateHomepageBannerSchema = homepageBannerSchema.partial().strict();
