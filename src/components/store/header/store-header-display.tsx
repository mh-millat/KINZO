"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";
import DesktopHeader from "./desktop-header";
import MobileHeader from "./mobile-header";
import MobileBottomNav from "./mobile-bottom-nav";

type CategoryNavItem = { name: string; slug: string };

function HeaderArrivalFallback() {
  return (
    <div className="hidden px-3 pt-2.5 sm:px-5 lg:px-6 md:block" aria-hidden="true">
      <div className="glass-nav mx-auto h-[104px] w-full max-w-[1680px] rounded-2xl" />
    </div>
  );
}

export default function StoreHeaderDisplay({
  categories,
  adminPanelRole,
  isAuthenticated,
}: {
  categories: CategoryNavItem[];
  adminPanelRole: "OWNER" | "ADMIN" | null;
  isAuthenticated: boolean;
}) {
  const pathname = usePathname();

  // The cart has its own compact checkout header and no storefront bottom bar.
  if (pathname === "/cart") return null;

  return (
    <>
      <Suspense fallback={<HeaderArrivalFallback />}>
        <DesktopHeader
          categories={categories}
          adminPanelRole={adminPanelRole}
          isAuthenticated={isAuthenticated}
        />
      </Suspense>
      <MobileHeader adminPanelRole={adminPanelRole} isAuthenticated={isAuthenticated} />
      <MobileBottomNav categories={categories} />
    </>
  );
}
