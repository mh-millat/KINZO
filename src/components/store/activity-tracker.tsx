"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useStorefrontState } from "@/components/providers/storefront-state-provider";

export default function ActivityTracker() {
  const { isAuthenticated } = useStorefrontState();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedRef = useRef<string>("");

  useEffect(() => {
    if (!isAuthenticated || !pathname) return;

    const query = searchParams.get("q")?.trim() ?? "";
    const fullPath = query ? `${pathname}?q=${query}` : pathname;
    if (lastTrackedRef.current === fullPath) return;

    let action: "PRODUCT_VIEW" | "CATEGORY_VIEW" | "SEARCH_QUERY" | null = null;
    let description = "";

    if (pathname.startsWith("/products/")) {
      action = "PRODUCT_VIEW";
      description = `Viewed product ${pathname.replace("/products/", "")}`;
    } else if (pathname.startsWith("/categories/")) {
      action = "CATEGORY_VIEW";
      description = `Viewed category ${pathname.replace("/categories/", "")}`;
    } else if (pathname === "/search" && query) {
      action = "SEARCH_QUERY";
      description = `Searched for "${query}"`;
    }

    if (!action) return;
    lastTrackedRef.current = fullPath;

    void fetch("/api/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, description, path: fullPath }),
      keepalive: true,
    }).catch(() => {});
  }, [isAuthenticated, pathname, searchParams]);

  return null;
}
