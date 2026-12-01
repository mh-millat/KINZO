"use client";

import { useEffect } from "react";
import { refreshClientSession } from "@/lib/auth/auth-client.service";

const REFRESH_INTERVAL = 60 * 1000;
const REFRESH_AFTER = 10 * 60 * 1000;
const ACTIVE_WINDOW = 15 * 60 * 1000;

export default function AuthSessionProvider() {
  useEffect(() => {
    let lastActivity = Date.now();
    let lastRefresh = Date.now();
    let refreshing = false;
    let mounted = true;

    const originalFetch = window.fetch.bind(window);

    window.fetch = async (
      input: RequestInfo | URL,
      init?: RequestInit
    ): Promise<Response> => {
      let request: Request;

      try {
        request = new Request(input, init);
      } catch {
        return originalFetch(input, init);
      }

      const retryRequest = request.clone();
      const response = await originalFetch(request);
      const url = new URL(request.url);

      const isProtectedApi =
        url.origin === window.location.origin &&
        url.pathname.startsWith("/api/") &&
        !url.pathname.startsWith("/api/auth/");

      if (response.status !== 401 || !isProtectedApi) {
        return response;
      }

      const refreshed = await refreshClientSession();

      if (!refreshed) {
        if (
          window.location.pathname.startsWith("/admin") ||
          window.location.pathname.startsWith("/account")
        ) {
          const next =
            window.location.pathname + window.location.search;

          window.location.replace(
            `/login?next=${encodeURIComponent(next)}`
          );
        }

        return response;
      }

      const retryResponse = await originalFetch(retryRequest);

      if (
        retryResponse.status === 401 &&
        (
          window.location.pathname.startsWith("/admin") ||
          window.location.pathname.startsWith("/account")
        )
      ) {
        const next =
          window.location.pathname + window.location.search;

        window.location.replace(
          `/login?next=${encodeURIComponent(next)}`
        );
      }

      return retryResponse;
    };

    async function refreshIfNeeded() {
      if (refreshing || !mounted) return;

      const now = Date.now();

      if (now - lastActivity > ACTIVE_WINDOW) return;
      if (now - lastRefresh < REFRESH_AFTER) return;

      refreshing = true;

      try {
        if (await refreshClientSession()) {
          lastRefresh = Date.now();
        }
      } finally {
        refreshing = false;
      }
    }

    function handleActivity() {
      lastActivity = Date.now();
      void refreshIfNeeded();
    }

    const activityEvents = [
      "pointerdown",
      "keydown",
      "touchstart",
      "scroll",
    ] as const;

    activityEvents.forEach((event) => {
      window.addEventListener(event, handleActivity, {
        passive: true,
      });
    });

    window.addEventListener("focus", handleActivity);

    const visibilityHandler = () => {
      if (document.visibilityState === "visible") {
        handleActivity();
      }
    };

    document.addEventListener("visibilitychange", visibilityHandler);

    const interval = window.setInterval(() => {
      void refreshIfNeeded();
    }, REFRESH_INTERVAL);

    return () => {
      mounted = false;
      window.clearInterval(interval);

      window.fetch = originalFetch;

      activityEvents.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });

      window.removeEventListener("focus", handleActivity);
      document.removeEventListener(
        "visibilitychange",
        visibilityHandler
      );
    };
  }, []);

  return null;
}
