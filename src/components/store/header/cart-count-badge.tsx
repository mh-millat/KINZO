"use client";

import { useSyncExternalStore } from "react";
import { useStorefrontState } from "@/components/providers/storefront-state-provider";

function subscribeToHydration() {
  return () => {};
}

function getHydratedSnapshot() {
  return true;
}

function getServerSnapshot() {
  return false;
}

export default function CartCountBadge() {
  const { cartCount, isAuthenticated } = useStorefrontState();
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    getHydratedSnapshot,
    getServerSnapshot,
  );

  // Guest cart data comes from localStorage, which is unavailable to the server.
  // Keep the server value during hydration, including for delayed Suspense boundaries.
  const count = isAuthenticated || hydrated ? cartCount : 0;

  return <>{count > 99 ? "99+" : count}</>;
}
