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
  Clock3,
  CheckCircle2,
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
import KinzoLogo from "@/components/shared/kinzo-logo";
import { showConfirm, showError, showSuccess } from "@/lib/sweetalert";

type AdminRole = "ADMIN" | "OWNER";

type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  ownerOnly?: boolean;
  exact?: boolean;
};

const navigationSections: { label: string; items: NavigationItem[] }[] = [
  {
    label: "Order Management",
    items: [
      { label: "New / Unconfirmed", href: "/admin/orders/unconfirmed", icon: Clock3 },
      { label: "Confirmed Orders", href: "/admin/orders/confirmed", icon: CheckCircle2 },
      { label: "All Orders", href: "/admin/orders", icon: ShoppingBag, exact: true },
    ],
  },
  {
    label: "Catalog",
    items: [
      { label: "Products", href: "/admin/products", icon: Package },
      { label: "Categories", href: "/admin/categories", icon: Tags },
      { label: "Brands", href: "/admin/brands", icon: Tag },
    ],
  },
  {
    label: "Inventory",
    items: [
      { label: "Stock Overview", href: "/admin/inventory", icon: Boxes, exact: true },
      { label: "Low Stock Alerts", href: "/admin/inventory/low-stock", icon: AlertTriangle },
    ],
  },
  {
    label: "Users & Access",
    items: [
      { label: "Manage Users", href: "/admin/customers", icon: Users },
      { label: "Admin Management", href: "/admin/admins", icon: UserCog, ownerOnly: true },
    ],
  },
  {
    label: "Marketing & Storefront",
    items: [
      { label: "Coupons & Offers", href: "/admin/coupons", icon: Ticket },
      { label: "Homepage & Banners", href: "/admin/homepage", icon: PanelsTopLeft },
    ],
  },
  {
    label: "Logistics & Analytics",
    items: [
      { label: "Delivery Settings", href: "/admin/delivery", icon: Truck },
      { label: "Sales Reports", href: "/admin/reports", icon: BarChart3 },
    ],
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
  const [hovered, setHovered] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  const expanded = mobileOpen || hovered;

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
        {/* <div className="mb-5 flex items-center gap-3 px-1.5">
          {expanded ? <KinzoLogo /> : <KinzoLogo compact />}
          <div
            className={`min-w-0 overflow-hidden whitespace-nowrap transition-all duration-200 ${
              expanded ? "w-auto opacity-100" : "w-0 opacity-0"
            }`}
          >
            <p className="text-[11px] text-muted-foreground">Management Panel</p>
          </div>
        </div> */}

        <div className="mb-5 flex min-w-0 items-center gap-2.5 overflow-hidden px-1.5">
          <div className="min-w-0 shrink-0">
            {expanded ? (
              <KinzoLogo className="h-7 w-auto max-w-35 object-contain" />
            ) : (
              <KinzoLogo
                compact
                className="h-7 w-auto max-w-11 object-contain"
              />
            )}
          </div>

          <div
            className={`min-w-0 overflow-hidden whitespace-nowrap transition-all duration-200 ${expanded ? "w-auto opacity-100" : "w-0 opacity-0"
              }`}
          >
            <p className="truncate text-[11px] text-muted-foreground">
              Management Panel
            </p>
          </div>
        </div>

        <nav aria-label="Admin navigation" className="min-h-0 flex-1 space-y-5 overflow-y-auto overflow-x-hidden pr-0.5">
          <div>
            {expanded && (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Overview
              </p>
            )}
            <Link
              href="/admin"
              title="Dashboard"
              onClick={() => setMobileOpen(false)}
              aria-current={pathname === "/admin" ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-xs font-medium transition-colors ${expanded ? "" : "justify-center"
                } ${pathname === "/admin"
                  ? "bg-primary text-white shadow-sm"
                  : "text-foreground/85 hover:bg-primary/15 hover:text-primary"
                }`}
            >
              <LayoutDashboard size={18} className="shrink-0" />
              {expanded && (
                <>
                  <span className="truncate">Dashboard</span>
                  <ChevronRight size={14} className="ml-auto shrink-0" />
                </>
              )}
            </Link>
          </div>

          {navigationSections.map((section) => {
            const visibleItems = section.items.filter(
              (item) => !item.ownerOnly || role === "OWNER",
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={section.label}>
                {expanded && (
                  <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {section.label}
                  </p>
                )}
                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = item.exact
                      ? pathname === item.href
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        title={item.label}
                        onClick={() => setMobileOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left text-xs font-medium transition-colors ${expanded ? "" : "justify-center"
                          } ${active
                            ? "bg-primary text-white shadow-sm"
                            : "text-foreground/85 hover:bg-primary/15 hover:text-primary"
                          }`}
                      >
                        <Icon size={18} className="shrink-0" />
                        {expanded && (
                          <>
                            <span className="truncate">{item.label}</span>
                            <ChevronRight size={14} className="ml-auto shrink-0" />
                          </>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div>
            {expanded && (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                System &amp; Account
              </p>
            )}
            <div className="space-y-1">
              {role === "OWNER" && (
                <Link
                  href="/admin/security"
                  title="Security Audit Logs"
                  onClick={() => setMobileOpen(false)}
                  className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left text-xs font-medium transition-colors ${expanded ? "" : "justify-center"
                    } ${pathname === "/admin/security" || pathname.startsWith("/admin/security/")
                      ? "bg-primary text-white shadow-sm"
                      : "text-foreground/85 hover:bg-primary/15 hover:text-primary"
                    }`}
                >
                  <ShieldCheck size={18} className="shrink-0" />
                  {expanded && (
                    <>
                      <span className="truncate">Security Audit Logs</span>
                      <ChevronRight size={14} className="ml-auto shrink-0" />
                    </>
                  )}
                </Link>
              )}

              <Link
                href="/admin/profile"
                title="Profile"
                onClick={() => setMobileOpen(false)}
                className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left text-xs font-medium transition-colors ${expanded ? "" : "justify-center"
                  } ${pathname === "/admin/profile"
                    ? "bg-primary text-white shadow-sm"
                    : "text-foreground/85 hover:bg-primary/15 hover:text-primary"
                  }`}
              >
                <UserRound size={18} className="shrink-0" />
                {expanded && (
                  <>
                    <span className="truncate">Profile</span>
                    <ChevronRight size={14} className="ml-auto shrink-0" />
                  </>
                )}
              </Link>
            </div>
          </div>
        </nav>

        <div className="mt-4 border-t border-border pt-3">
          {expanded && (
            <div className="mb-3 flex items-center gap-2.5 rounded-xl bg-muted/70 p-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                {role === "OWNER" ? (
                  <ShieldCheck size={16} />
                ) : (
                  <Store size={16} />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold">{role}</p>
                <p className="text-[11px] text-muted-foreground">Authorized access</p>
              </div>
            </div>
          )}

          <div className="space-y-1">
            <button
              type="button"
              title="Logout"
              disabled={logoutLoading}
              onClick={() => void performLogout("/api/auth/logout")}
              className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-xs text-foreground/85 transition-colors hover:bg-muted disabled:opacity-50 ${expanded ? "" : "justify-center"
                }`}
            >
              <LogOut size={16} className="shrink-0" />
              {expanded && <span>{logoutLoading ? "Please wait..." : "Logout"}</span>}
            </button>
            <button
              type="button"
              title="Logout Other Devices"
              disabled={logoutLoading}
              onClick={() => void handleLogoutOtherDevices()}
              className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-xs text-secondary transition-colors hover:bg-secondary/10 disabled:opacity-50 ${expanded ? "" : "justify-center"
                }`}
            >
              <ShieldCheck size={16} className="shrink-0" />
              {expanded && <span>Logout Other Devices</span>}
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
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={`glass-nav fixed inset-y-0 left-0 z-50 flex w-72 flex-col overflow-hidden rounded-none border-y-0 border-l-0 p-3 transition-all duration-200 lg:translate-x-0 ${expanded ? "lg:w-72" : "lg:w-[74px]"
          } ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="mb-3 flex items-center justify-end lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 hover:bg-muted"
          >
            <X size={20} />
          </button>
        </div>
        {renderNavigation()}
      </aside>

      <div className="min-h-screen lg:pl-[74px]">
        <header className="glass-nav sticky top-0 z-30 flex h-14 items-center justify-between rounded-none border-x-0 border-t-0 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 hover:bg-muted lg:hidden"
            >
              <Menu size={20} />
            </button>
            <div>
              <p className="text-xs font-semibold sm:text-sm">Admin Dashboard</p>
              <p className="hidden text-[11px] text-muted-foreground sm:block">
                Manage your KINZO store
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/15 px-3 py-1.5 text-xs font-semibold text-primary transition hover:border-secondary/40 hover:bg-secondary/15 hover:text-secondary"
            >
              <Store size={14} />
              <span className="hidden sm:inline">Storefront Home</span>
            </Link>
            <span className="hidden rounded-full bg-secondary/15 px-2.5 py-1 text-[11px] font-semibold text-secondary sm:inline-flex">
              {role}
            </span>
            <Link
              href="/admin/profile"
              aria-label="Open profile"
              title="Owner / Admin Profile"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
            >
              <UserRound size={17} />
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-7">{children}</main>
      </div>
    </div>
  );
}
