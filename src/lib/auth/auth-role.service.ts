import { z } from "zod";

export const USER_ROLES = ["OWNER", "ADMIN", "MEMBER"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const userRoleSchema = z.enum(USER_ROLES);

export function isUserRole(value: unknown): value is UserRole {
  return userRoleSchema.safeParse(value).success;
}
