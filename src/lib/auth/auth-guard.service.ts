import "server-only";

import { NextRequest } from "next/server";
import { ObjectId } from "mongodb";

import { getCollection } from "@/lib/database";
import { verifyAccessToken } from "@/lib/auth/auth-token.service";
import { isUserRole, type UserRole } from "@/lib/auth/auth-role.service";

export type AuthenticatedUser = {
  id: string;
  role: UserRole;
  status: string;
  tokenVersion: number;
};

export async function getAuthenticatedUser(
  request: NextRequest
): Promise<AuthenticatedUser | null> {
  const accessToken = request.cookies.get("kinzo_access")?.value;

  if (!accessToken) {
    return null;
  }

  const payload = await verifyAccessToken(accessToken);

  if (!payload || !ObjectId.isValid(payload.userId)) {
    return null;
  }

  const users = await getCollection("users");

  const user = await users.findOne({
    _id: new ObjectId(payload.userId),
  }, {
    projection: {
      _id: 1,
      role: 1,
      status: 1,
      tokenVersion: 1,
    },
  });

  if (
    !user ||
    user.status !== "ACTIVE" ||
    !isUserRole(user.role) ||
    !Number.isSafeInteger(user.tokenVersion) ||
    user.tokenVersion < 0 ||
    payload.tokenVersion !== user.tokenVersion
  ) {
    return null;
  }

  return {
    id: user._id.toString(),
    role: user.role,
    status: user.status,
    tokenVersion: user.tokenVersion,
  };
}

export function hasRole(
  user: AuthenticatedUser,
  allowedRoles: UserRole[]
): boolean {
  return allowedRoles.includes(user.role);
}

export function hasAdminAccess(user: AuthenticatedUser): boolean {
  return user.role === "ADMIN" || user.role === "OWNER";
}

export function hasOwnerRole(user: AuthenticatedUser): boolean {
  return user.role === "OWNER";
}
