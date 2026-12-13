import { Suspense } from "react";
import { headers } from "next/headers";
import { NextRequest } from "next/server";
import StoreHeader from "@/components/store/header/store-header";
import StoreFooter from "@/components/store/footer/store-footer";
import ActivityTracker from "@/components/store/activity-tracker";
import { StorefrontStateProvider } from "@/components/providers/storefront-state-provider";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import { getCartItemCount } from "@/lib/cart/cart.service";
import { getWishlistProductIds } from "@/lib/wishlist/wishlist.service";
import DeferredKinzoBotWidget from "@/components/store/deferred-kinzobot-widget";

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const requestHeaders = new Headers(await headers());
  const request = new NextRequest("http://localhost/", {
    headers: requestHeaders,
  });

  const user = await getAuthenticatedUser(request).catch(() => null);
  const adminPanelRole =
    user && hasAdminAccess(user) ? (user.role as "OWNER" | "ADMIN") : null;

  let initialCartCount = 0;
  let initialWishlistIds: string[] = [];

  if (user && ["MEMBER", "ADMIN", "OWNER"].includes(user.role)) {
    [initialCartCount, initialWishlistIds] = await Promise.all([
      getCartItemCount(user.id).catch(() => 0),
      getWishlistProductIds(user.id).catch(() => []),
    ]);
  }

  return (
    <StorefrontStateProvider
      initialIsAuthenticated={Boolean(user)}
      initialCartCount={initialCartCount}
      initialWishlistIds={initialWishlistIds}
    >
      <div className="min-h-screen bg-background text-foreground">
        <Suspense fallback={null}>
          <ActivityTracker />
        </Suspense>
        <StoreHeader
          adminPanelRole={adminPanelRole}
          isAuthenticated={Boolean(user)}
        />

        <main className="pb-20 md:pb-0">{children}</main>

        <StoreFooter />
        <DeferredKinzoBotWidget />
      </div>
    </StorefrontStateProvider>
  );
}
