
import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { env } from "@/lib/config/env";

export const runtime = "nodejs";

const COOKIE_MAX_AGE = 10 * 60;

export async function GET() {
  const clientId = env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    return NextResponse.json(
      { success: false, message: "Google Login is not configured" },
      { status: 503 }
    );
  }

  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const codeVerifier = randomBytes(48).toString("base64url");

  const codeChallenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");

  const redirectUri = new URL(
    "/api/auth/google/callback",
    env.NEXT_PUBLIC_APP_URL
  ).toString();

  const googleUrl = new URL(
    "https://accounts.google.com/o/oauth2/v2/auth"
  );

  googleUrl.searchParams.set("client_id", clientId);
  googleUrl.searchParams.set("redirect_uri", redirectUri);
  googleUrl.searchParams.set("response_type", "code");
  googleUrl.searchParams.set("scope", "openid email profile");
  googleUrl.searchParams.set("state", state);
  googleUrl.searchParams.set("nonce", nonce);
  googleUrl.searchParams.set("code_challenge", codeChallenge);
  googleUrl.searchParams.set("code_challenge_method", "S256");

  const response = NextResponse.redirect(googleUrl);

  const cookieOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/api/auth/google",
    maxAge: COOKIE_MAX_AGE,
  };

  response.cookies.set("kinzo_google_state", state, cookieOptions);
  response.cookies.set("kinzo_google_nonce", nonce, cookieOptions);
  response.cookies.set(
    "kinzo_google_verifier",
    codeVerifier,
    cookieOptions
  );

  return response;
}
