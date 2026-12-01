"use client";

import { Suspense, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { refreshClientSession } from "@/lib/auth/auth-client.service";

function ContinueSession() {
  const searchParams = useSearchParams();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const requestedNext = searchParams.get("next") || "/";

    const isAllowedDestination =
      requestedNext.startsWith("/") &&
      !requestedNext.startsWith("//") &&
      !requestedNext.includes("\\") &&
      (
        requestedNext === "/admin" ||
        requestedNext.startsWith("/admin/") ||
        requestedNext === "/account" ||
        requestedNext.startsWith("/account/")
      );

    const destination = isAllowedDestination ? requestedNext : "/";

    async function continueSession() {
      try {
        const success = await refreshClientSession();

        if (success) {
          window.location.replace(destination);
          return;
        }
      } catch {
        // The session could not be refreshed.
      }

      const loginUrl = new URL("/login", window.location.origin);
      if (isAllowedDestination) {
        loginUrl.searchParams.set("next", destination);
      }

      window.location.replace(
        `${loginUrl.pathname}${loginUrl.search}`
      );
    }

    void continueSession();
  }, [searchParams]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <div className="text-center">
        <p className="text-lg font-semibold">Restoring your session...</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Please wait while we securely verify your login.
        </p>
      </div>
    </main>
  );
}

export default function ContinuePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-muted-foreground">
            Restoring your session...
          </p>
        </main>
      }
    >
      <ContinueSession />
    </Suspense>
  );
}

