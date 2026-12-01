import { z } from "zod";

export const registerSchema = z.object({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().max(80).optional(),
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(8).refine(
        (value) => new TextEncoder().encode(value).length <= 72,
        "Password is too long"
    ),
    phone: z.string().trim().min(7).max(20).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;


export const loginSchema = z.object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(1).max(72),
});

export type LoginInput = z.infer<typeof loginSchema>;