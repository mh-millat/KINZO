
import "server-only";

import { createHash, randomBytes } from "node:crypto";

const REFRESH_TOKEN_EXPIRES_IN = 7 * 24 * 60 * 60;

export function generateRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

export function hashRefreshToken(token: string): string {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

export function getRefreshTokenExpiry(): Date {
  return new Date(
    Date.now() + REFRESH_TOKEN_EXPIRES_IN * 1000
  );
}
