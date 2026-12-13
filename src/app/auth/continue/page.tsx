"use client";

import { Suspense, useEffect, useRef } from "react";
import ArrivalCards from "@/components/shared/arrival-cards";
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
        <ArrivalCards layout="panels" count={1} className="mx-auto max-w-md" />
      </div>
    </main>
  );
}

export default function ContinuePage() {
  return (
    <Suspense
      fallback={<ArrivalCards layout="panels" count={1} className="mx-auto min-h-[70vh] max-w-md content-center px-4" />}
    >
      <ContinueSession />
    </Suspense>
  );
}

