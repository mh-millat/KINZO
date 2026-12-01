"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Boxes,
  Tags,
  Tag,
  AlertTriangle,
  ShoppingBag,
  Users,
  Ticket,
  Truck,
  PanelsTopLeft,
  BarChart3,
  ShieldCheck,
  Menu,
  X,
  LogOut,
  ChevronRight,
  Store,
  UserCog,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import ThemeToggle from "@/components/shared/theme-toggle";
import { showConfirm, showError, showSuccess } from "@/lib/sweetalert";

type AdminRole = "ADMIN" | "OWNER";

type NavigationItem = {
  label: string;
  href?: string;
  icon: LucideIcon;
};

const navigationSections: { label: string; items: NavigationItem[] }[] = [
  {
    label: "Catalog",
    items: [
      { label: "Products", href: "/admin/products", icon: Package },
      { label: "Categories", href: "/admin/categories", icon: Tags },
      { label: "Brands", href: "/admin/brands", icon: Tag },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
      { label: "Inventory", href: "/admin/inventory", icon: Boxes },
      { label: "Low Stock", href: "/admin/inventory/low-stock", icon: AlertTriangle },
      { label: "Customers", href: "/admin/customers", icon: Users },
    ],
  },
  {
    label: "Marketing",
    items: [
      { label: "Coupons & Offers", href: "/admin/coupons", icon: Ticket },
      { label: "Homepage & Banners", href: "/admin/homepage", icon: PanelsTopLeft },
    ],
  },
  {
    label: "Logistics",
    items: [{ label: "Delivery Settings", href: "/admin/delivery", icon: Truck }],
  },
  {
    label: "Analytics",
    items: [{ label: "Sales Reports", href: "/admin/reports", icon: BarChart3 }],
  },
];

export default function AdminShell({
  children,
  role,
}: {
  children: React.ReactNode;
  role: AdminRole;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  async function performLogout(endpoint: "/api/auth/logout" | "/api/auth/logout-all") {
    if (logoutLoading) return;

    setLogoutLoading(true);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        throw new Error("LOGOUT_FAILED");
      }

      if (endpoint === "/api/auth/logout-all") {
        await showSuccess({
          title: "Other devices logged out",
          text: "This device remains signed in.",
        });
      } else {
        router.replace("/login");
        router.refresh();
      }
    } catch {
      await showError({
        title: "Logout unsuccessful",
        text: "Unable to log out. Please try again.",
      });
    } finally {
      setLogoutLoading(false);
    }
  }

  async function handleLogoutOtherDevices() {
    if (logoutLoading) return;

    const confirmed = await showConfirm({
      title: "Log out other devices?",
      text: "Other browsers and devices will be signed out. You will remain signed in on this device.",
      confirmButtonText: "Log out other devices",
      cancelButtonText: "Cancel",
      icon: "warning",
    });

    if (confirmed) {
      await performLogout("/api/auth/logout-all");
    }
  }

  function renderNavigation() {
    return (
      <>
        <div className="mb-7 flex items-center gap-3 px-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-xl font-bold text-white">
            K
          </div>
          <div>
            <p className="text-xl font-bold tracking-wide">KINZO</p>
            <p className="text-xs text-muted-foreground">Management Panel</p>
          </div>
        </div>

        <nav aria-label="Admin navigation" className="space-y-6">
          <div>
            <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Overview
            </p>
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              aria-current={pathname === "/admin" ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
                pathname === "/admin"
                  ? "bg-primary text-white"
                  : "text-foreground hover:bg-muted"
              }`}
            >
              <LayoutDashboard size={19} />
              Dashboard
              <ChevronRight size={16} className="ml-auto" />
            </Link>
          </div>

          {navigationSections.map((section) => (
            <div key={section.label}>
              <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {section.label}
              </p>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  if (item.href) {
                    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition-colors ${
                          active ? "bg-primary text-white" : "text-foreground hover:bg-muted"
                        }`}
                      >
                        <Icon size={19} />
                        <span>{item.label}</span>
                        <ChevronRight size={16} className="ml-auto" />
                      </Link>
                    );
                  }
                  return (
                    <button
                      key={item.label}
                      type="button"
                      disabled
                      title="This section is not available yet"
                      className="flex w-full cursor-not-allowed items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-muted-foreground opacity-65"
                    >
                      <Icon size={19} />
                      <span>{item.label}</span>
                      <span className="ml-auto text-[10px]">Soon</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}


          {role === "OWNER" && (
            <div>
              <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                System Controls
              </p>
              <div className="space-y-1">
                <Link
                  href="/admin/admins"
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-foreground transition hover:bg-muted"
                >
                  <UserCog size={19} />
                  <span>Admin Management</span>
                </Link>
                <Link href="/admin/security" className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-foreground transition hover:bg-muted"><ShieldCheck size={19} /><span>Security Governance</span></Link>
              </div>
            </div>
          )}
        </nav>

        <div className="mt-auto border-t border-border pt-5">
          <div className="mb-4 flex items-center gap-3 rounded-xl bg-muted p-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
              {role === "OWNER" ? (
                <ShieldCheck size={19} />
              ) : (
                <Store size={19} />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold">{role}</p>
              <p className="text-xs text-muted-foreground">Authorized access</p>
            </div>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              disabled={logoutLoading}
              onClick={() => void performLogout("/api/auth/logout")}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              <LogOut size={18} />
              {logoutLoading ? "Please wait..." : "Logout"}
            </button>
            <button
              type="button"
              disabled={logoutLoading}
              onClick={() => void handleLogoutOtherDevices()}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-red-600 transition-colors hover:bg-red-500/10 disabled:opacity-50"
            >
              <ShieldCheck size={18} />
              Logout Other Devices
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border bg-card p-5 transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-4 flex items-center justify-end lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-2 hover:bg-muted"
          >
            <X size={21} />
          </button>
        </div>
        {renderNavigation()}
      </aside>

      <div className="min-h-screen lg:pl-72">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 hover:bg-muted lg:hidden"
            >
              <Menu size={22} />
            </button>
            <div>
              <p className="text-sm font-semibold">Admin Dashboard</p>
              <p className="hidden text-xs text-muted-foreground sm:block">
                Manage your KINZO store
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary sm:inline-flex">
              {role}
            </span>
            <Link
              href="/profile"
              aria-label="Open profile"
              title="Profile"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border text-foreground transition-colors hover:bg-muted"
            >
              <UserRound size={19} />
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}













