import { Suspense } from "react";
import DesktopHeader from "./desktop-header";
import MobileHeader from "./mobile-header";
import MobileBottomNav from "./mobile-bottom-nav";
import { getActiveCategories } from "@/lib/category/category.service";

export default async function StoreHeader({
  adminPanelRole = null,
  isAuthenticated = false,
}: {
  adminPanelRole?: "OWNER" | "ADMIN" | null;
  isAuthenticated?: boolean;
}) {
  const activeCategories = await getActiveCategories();

  const categories = activeCategories.map((category) => ({
    name: category.name,
    slug: category.slug,
  }));

  return (
    <>
      <Suspense fallback={null}>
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
