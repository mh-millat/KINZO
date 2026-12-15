import StoreHeaderDisplay from "./store-header-display";
import { getActiveCategories } from "@/lib/category/category.service";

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
    <StoreHeaderDisplay
      categories={categories}
      adminPanelRole={adminPanelRole}
      isAuthenticated={isAuthenticated}
    />
  );
}
