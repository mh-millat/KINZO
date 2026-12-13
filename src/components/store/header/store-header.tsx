import { Suspense } from "react";
import DesktopHeader from "./desktop-header";
import MobileHeader from "./mobile-header";
import MobileBottomNav from "./mobile-bottom-nav";
import { getActiveCategories } from "@/lib/category/category.service";

function HeaderArrivalFallback() {
  return (
    <div className="hidden px-3 pt-2.5 sm:px-5 lg:px-6 md:block" aria-hidden="true">
      <div className="glass-nav mx-auto h-[104px] w-full max-w-[1680px] rounded-2xl" />
    </div>
  );
}

export default async function StoreHeader({
  adminPanelRole = null,
  isAuthenticated = false,
}: {
  adminPanelRole?: "OWNER" | "ADMIN" | null;
  isAuthenticated?: boolean;
}) {
  const activeCategories = await getActiveCategories().catch(() => []);

  const categories = activeCategories.map((category) => ({
    name: category.name,
    slug: category.slug,
  }));

  return (
    <>
      <Suspense fallback={<HeaderArrivalFallback />}>
        <DesktopHeader
          categories={categories}
          adminPanelRole={adminPanelRole}
          isAuthenticated={isAuthenticated}
        />
      </Suspense>
      <MobileHeader
        adminPanelRole={adminPanelRole}
        isAuthenticated={isAuthenticated}
      />
      <MobileBottomNav categories={categories} />
    </>
  );
}
