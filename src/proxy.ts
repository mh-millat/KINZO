import { NextRequest, NextResponse } from "next/server";

import { verifyAccessToken } from "@/lib/auth/auth-token.service";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const isAdminRoute =
    pathname === "/admin" || pathname.startsWith("/admin/");

  const isAdminApiRoute =
    pathname === "/api/admin" || pathname.startsWith("/api/admin/");

  const isAccountRoute =
    pathname === "/account" || pathname.startsWith("/account/");

  if (!isAdminRoute && !isAdminApiRoute && !isAccountRoute) {
    return NextResponse.next();
  }

  const accessToken = request.cookies.get("kinzo_access")?.value;
  const refreshToken = request.cookies.get("kinzo_refresh")?.value;

  const payload = accessToken
    ? await verifyAccessToken(accessToken)
    : null;

  if (!payload) {
    if (isAdminApiRoute) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    const requestedDestination = `${pathname}${search}`;

    if (refreshToken) {
      const continueUrl = new URL("/auth/continue", request.url);
      continueUrl.searchParams.set("next", requestedDestination);

      return NextResponse.redirect(continueUrl);
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", requestedDestination);

    return NextResponse.redirect(loginUrl);
  }

  if (isAdminRoute || isAdminApiRoute) {
    if (payload.role !== "ADMIN" && payload.role !== "OWNER") {
      if (isAdminApiRoute) {
        return NextResponse.json(
          { success: false, message: "Access denied" },
          { status: 403 }
        );
      }

      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  if (isAccountRoute && payload.role !== "MEMBER") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/account/:path*"],
};
