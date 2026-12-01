import DesktopHeader from "./desktop-header";
import MobileHeader from "./mobile-header";
import MobileBottomNav from "./mobile-bottom-nav";
import { getActiveCategories } from "@/lib/category/category.service";

export default async function StoreHeader() {
  const activeCategories = await getActiveCategories();
  const categories = activeCategories.map((category) => ({
    name: category.name,
    slug: category.slug,
  }));

  return (
    <>
      <DesktopHeader categories={categories} />
      <MobileHeader />
      <MobileBottomNav categories={categories} />
    </>
  );
}
