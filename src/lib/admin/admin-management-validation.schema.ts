import { z } from "zod";

export const adminManagementListSchema = z.object({
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).optional(),
}).strict();

export const adminRoleUpdateSchema = z.object({
    role: z.enum(["ADMIN", "MEMBER"]),
}).strict();

export type AdminManagementListInput = z.infer<typeof adminManagementListSchema>;
export type AdminRoleUpdateInput = z.infer<typeof adminRoleUpdateSchema>;
