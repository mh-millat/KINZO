import { z } from "zod";

export const adminAuditListSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  action: z.string().trim().max(80).optional(),
  search: z.string().trim().max(100).optional(),
}).strict();

export type AdminAuditListInput = z.infer<typeof adminAuditListSchema>;