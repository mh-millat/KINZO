import { headers } from "next/headers";
import { NextRequest } from "next/server";
import DesktopHeader from "./desktop-header";
import MobileHeader from "./mobile-header";
import MobileBottomNav from "./mobile-bottom-nav";
import { getActiveCategories } from "@/lib/category/category.service";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import { getCart } from "@/lib/cart/cart.service";

export default async function StoreHeader() {
  const requestHeaders = new Headers(await headers());
  const request = new NextRequest("http://localhost/", {
    headers: requestHeaders,
  });

  const [activeCategories, user] = await Promise.all([
    getActiveCategories(),
    getAuthenticatedUser(request).catch(() => null),
  ]);

  const categories = activeCategories.map((category) => ({
    name: category.name,
    slug: category.slug,
  }));

  const adminPanelRole =
    user && hasAdminAccess(user) ? (user.role as "OWNER" | "ADMIN") : null;

  let initialCartCount = 0;
  if (user && ["MEMBER", "ADMIN"].includes(user.role)) {
    const cart = await getCart(user.id).catch(() => null);
    initialCartCount = cart?.totalItems ?? 0;
  }

  return (
    <>
      <DesktopHeader
        categories={categories}
        adminPanelRole={adminPanelRole}
        initialCartCount={initialCartCount}
        isAuthenticated={Boolean(user)}
      />
      <MobileHeader
        adminPanelRole={adminPanelRole}
        initialCartCount={initialCartCount}
        isAuthenticated={Boolean(user)}
      />
      <MobileBottomNav
        categories={categories}
        initialCartCount={initialCartCount}
        isAuthenticated={Boolean(user)}
      />
    </>
  );
}
