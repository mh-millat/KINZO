import { headers } from "next/headers";
import { NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { getAuthenticatedUser, hasOwnerRole } from "@/lib/auth/auth-guard.service";

export default async function OwnerOnlySecurityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const requestHeaders = new Headers(await headers());
  const request = new NextRequest("http://localhost/admin/security", {
    headers: requestHeaders,
  });

  const user = await getAuthenticatedUser(request);

  if (!user) {
    redirect("/login?next=%2Fadmin%2Fsecurity");
  }

  if (!hasOwnerRole(user)) {
    redirect("/admin");
  }

  return <>{children}</>;
}
