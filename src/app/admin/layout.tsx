import { headers } from "next/headers";
import { NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth/auth-guard.service";
import AdminShell from "@/components/admin/admin-shell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const requestHeaders = new Headers(await headers());
  const request = new NextRequest("http://localhost/admin", {
    headers: requestHeaders,
  });

  const user = await getAuthenticatedUser(request);

  if (!user) {
    redirect("/login?next=%2Fadmin");
  }

  if (user.role !== "ADMIN" && user.role !== "OWNER") {
    redirect("/");
  }

  return (
    <AdminShell role={user.role}>
      {children}
    </AdminShell>
  );
}
