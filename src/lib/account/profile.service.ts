
import "server-only";

import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/database";
import type { ProfileUpdateInput } from "@/lib/account/profile-update.schema";

export class ProfileError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message);
    this.name = "ProfileError";
  }
}

export async function getAccountProfile(userId: string) {
  if (!ObjectId.isValid(userId)) {
    throw new ProfileError("Invalid user ID", 400);
  }

  const users = await getCollection("users");

  const user = await users.findOne(
    { _id: new ObjectId(userId) },
    { projection: { passwordHash: 0 } }
  );

  if (!user) {
    throw new ProfileError("User not found", 404);
  }

  return {
    id: user._id.toString(),
    firstName: user.firstName,
    lastName: user.lastName ?? null,
    email: user.email,
    phone: user.phone ?? null,
    avatarUrl: user.avatarUrl ?? null,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function updateAccountProfile(
  userId: string,
  input: ProfileUpdateInput
) {
  if (!ObjectId.isValid(userId)) {
    throw new ProfileError("Invalid user ID", 400);
  }

  const users = await getCollection("users");

  const updateData: Record<string, string | null | Date> = {
    updatedAt: new Date(),
  };

  if (input.firstName !== undefined) {
    updateData.firstName = input.firstName;
  }

  if (input.lastName !== undefined) {
    updateData.lastName = input.lastName;
  }

  if (input.phone !== undefined) {
    updateData.phone = input.phone;
  }

  const result = await users.updateOne(
    { _id: new ObjectId(userId) },
    { $set: updateData }
  );

  if (result.matchedCount !== 1) {
    throw new ProfileError("User not found", 404);
  }

  return getAccountProfile(userId);
}
