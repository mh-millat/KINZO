"use client";

let refreshPromise: Promise<boolean> | null = null;

async function performRefresh(): Promise<boolean> {
  try {
    const response = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
    });

    const data = await response.json().catch(() => null);

    return response.ok && data?.success === true;
  } catch {
    return false;
  }
}

export function refreshClientSession(): Promise<boolean> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    if (typeof navigator !== "undefined" && navigator.locks) {
      return navigator.locks.request(
        "kinzo-auth-refresh",
        { mode: "exclusive" },
        performRefresh
      );
    }

    return performRefresh();
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}
