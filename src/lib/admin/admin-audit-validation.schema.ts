import { z } from "zod";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Invalid calendar date");

export const adminAuditListSchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    action: z.string().trim().max(80).optional(),
    resourceType: z.string().trim().max(80).optional(),
    fromDate: dateSchema.optional(),
    toDate: dateSchema.optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict()
  .superRefine((data, context) => {
    if (data.fromDate && data.toDate && data.fromDate > data.toDate) {
      context.addIssue({
        code: "custom",
        path: ["toDate"],
        message: "End date cannot be earlier than start date",
      });
    }
  });

export type AdminAuditListInput = z.infer<typeof adminAuditListSchema>;
