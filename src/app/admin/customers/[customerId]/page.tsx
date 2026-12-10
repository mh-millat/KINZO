"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Clock3,
  Globe,
  Laptop,
  Mail,
  MapPin,
  RefreshCw,
  ShieldCheck,
  ShieldX,
  UserRound,
} from "lucide-react";
import {
  showConfirm,
  showErrorToast,
  showSuccess,
} from "@/lib/sweetalert";

type UserActivityDetails = {
  customer: {
    id: string;
    firstName: string;
    lastName: string | null;
    name: string;
    email: string;
    phone: string | null;
    role: "MEMBER" | "ADMIN" | "OWNER";
    status: "ACTIVE" | "SUSPENDED";
    suspensionReason: string | null;
    emailVerified: boolean;
    phoneVerified: boolean;
    avatarUrl: string | null;
    createdAt: string;
    updatedAt: string;
    lastLoginAt: string | null;
  };
  accessSummary: {
    totalSessions: number;
    activeSessions: number;
    latestIp: string | null;
    latestLocation: string;
    latestDevice: string;
  };
  sessions: {
    id: string;
    ipAddress: string | null;
    location: string;
    country: string | null;
    city: string | null;
    region: string | null;
    locationSource: string;
    deviceType: string;
    browser: string;
    os: string;
    userAgent: string | null;
    status: "ACTIVE" | "REVOKED" | "EXPIRED";
    lastActiveAt: string;
    createdAt: string;
    expiresAt: string;
    revokedAt: string | null;
  }[];
  activities: {
    id: string;
    action: string;
    category: string;
    description: string;
    path: string | null;
    ipAddress: string | null;
    location: string | null;
    device: string | null;
    createdAt: string;
  }[];
};

type ApiResponse = {
  success: boolean;
  message?: string;
  data: UserActivityDetails;
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function statusClass(status: string) {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-500/15 text-emerald-500 border border-emerald-500/25";
    case "SUSPENDED":
    case "REVOKED":
      return "bg-red-500/15 text-red-500 border border-red-500/25";
    case "EXPIRED":
    default:
      return "bg-muted text-muted-foreground border border-border";
  }
}

function roleClass(role: string) {
  if (role === "OWNER") return "border border-secondary/40 bg-secondary/20 text-secondary";
  if (role === "ADMIN") return "border border-primary/40 bg-primary/15 text-primary";
  return "border border-border bg-muted text-muted-foreground";
}

function categoryClass(category: string) {
  switch (category) {
    case "AUTH":
      return "bg-primary/15 text-primary";
    case "ORDER":
    case "PAYMENT":
      return "bg-secondary/20 text-secondary";
    case "CART":
    case "WISHLIST":
      return "bg-emerald-500/15 text-emerald-500";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export default function AdminUserActivityDetailPage() {
  const params = useParams<{ customerId: string }>();
  const customerId = params.customerId;

  const [details, setDetails] = useState<UserActivityDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingStatus, setSavingStatus] = useState(false);
  const [suspensionReason, setSuspensionReason] = useState("");
  const [error, setError] = useState("");

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/admin/customers/${encodeURIComponent(customerId)}`,
        { cache: "no-store" },
      );
      const result = (await response.json().catch(() => null)) as ApiResponse | null;
      if (!response.ok || !result?.success || !result.data) {
        throw new Error(result?.message || "User telemetry could not be loaded.");
      }
      setDetails(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load user details.");
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  async function handleStatusChange(nextStatus: "ACTIVE" | "SUSPENDED") {
    if (!details) return;

    if (nextStatus === "SUSPENDED" && suspensionReason.trim().length < 5) {
      await showErrorToast({
        title: "Suspension reason required",
        text: "Please enter at least 5 characters explaining why this account is being suspended.",
      });
      return;
    }

    const confirmed = await showConfirm({
      title: nextStatus === "SUSPENDED" ? "Suspend user account?" : "Reactivate user account?",
      text:
        nextStatus === "SUSPENDED"
          ? `${details.customer.email} will be signed out of all active sessions immediately.`
          : `${details.customer.email} will regain access to the platform.`,
      confirmButtonText: nextStatus === "SUSPENDED" ? "Suspend User" : "Reactivate User",
      cancelButtonText: "Cancel",
      icon: "warning",
    });

    if (!confirmed) return;

    setSavingStatus(true);
    try {
      const response = await fetch(
        `/api/admin/customers/${encodeURIComponent(customerId)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            nextStatus === "SUSPENDED"
              ? { status: "SUSPENDED", reason: suspensionReason.trim() }
              : { status: "ACTIVE" },
          ),
        },
      );
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Could not update user status.");
      }

      setSuspensionReason("");
      await showSuccess({
        title: "Account updated",
        text: `User is now ${nextStatus}.`,
      });
      await loadDetails();
    } catch (err) {
      await showErrorToast({
        title: "Status update failed",
        text: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setSavingStatus(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/customers"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
          >
            <ArrowLeft size={14} />
            Back to Manage Users
          </Link>
          <div>
            <p className="text-xs text-muted-foreground">User Access &amp; Activity Inspector</p>
            <h1 className="text-lg font-bold tracking-tight">
              {details?.customer.name ?? "User Telemetry"}
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadDetails()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 p-4 text-xs text-red-500">
          {error}
        </div>
      )}

      {loading || !details ? (
        <div className="glass-card flex min-h-64 items-center justify-center rounded-2xl p-8 text-xs text-muted-foreground">
          <RefreshCw size={20} className="mr-2 animate-spin" />
          Loading user access &amp; activity...
        </div>
      ) : (
        <>
          {/* Identity & Access Summary */}
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
                    <UserRound size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-foreground">{details.customer.name}</h2>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Mail size={12} />
                      {details.customer.email}
                    </p>
                  </div>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${roleClass(details.customer.role)}`}>
                  {details.customer.role}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                <div className="rounded-xl border border-border/70 p-2.5">
                  <p className="text-[11px] text-muted-foreground">Status</p>
                  <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClass(details.customer.status)}`}>
                    {details.customer.status}
                  </span>
                </div>
                <div className="rounded-xl border border-border/70 p-2.5">
                  <p className="text-[11px] text-muted-foreground">Last Login</p>
                  <p className="mt-1 font-medium text-foreground">
                    {formatDate(details.customer.lastLoginAt)}
                  </p>
                </div>
              </div>

              {details.customer.role === "MEMBER" && (
                <div className="border-t border-border pt-3 space-y-2">
                  {details.customer.status === "ACTIVE" ? (
                    <>
                      <input
                        type="text"
                        value={suspensionReason}
                        onChange={(e) => setSuspensionReason(e.target.value)}
                        placeholder="Suspension reason (min 5 chars)..."
                        className="h-8 w-full rounded-lg border border-border bg-background px-2.5 text-xs outline-none focus:border-primary"
                      />
                      <button
                        type="button"
                        disabled={savingStatus}
                        onClick={() => void handleStatusChange("SUSPENDED")}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500 hover:bg-red-500/20 disabled:opacity-50"
                      >
                        <ShieldX size={13} />
                        Suspend Account
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={savingStatus}
                      onClick={() => void handleStatusChange("ACTIVE")}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      <ShieldCheck size={13} />
                      Reactivate Account
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Where Accessing From */}
            <section className="glass-card rounded-2xl p-5 lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                    Access Telemetry
                  </p>
                  <h2 className="text-sm font-bold text-foreground">
                    Where This User Is Accessing From
                  </h2>
                </div>
                <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary">
                  {details.accessSummary.activeSessions} Active / {details.accessSummary.totalSessions} Sessions
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                <div className="rounded-xl border border-border/70 bg-background/40 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <MapPin size={13} className="text-secondary" />
                    Latest Location
                  </p>
                  <p className="mt-1.5 font-semibold text-foreground">
                    {details.accessSummary.latestLocation}
                  </p>
                </div>

                <div className="rounded-xl border border-border/70 bg-background/40 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Globe size={13} className="text-primary" />
                    Latest IP Address
                  </p>
                  <p className="mt-1.5 font-mono font-semibold text-foreground">
                    {details.accessSummary.latestIp ?? "Not captured"}
                  </p>
                </div>

                <div className="rounded-xl border border-border/70 bg-background/40 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Laptop size={13} className="text-primary" />
                    Latest Device &amp; Browser
                  </p>
                  <p className="mt-1.5 font-semibold text-foreground">
                    {details.accessSummary.latestDevice}
                  </p>
                </div>
              </div>
            </section>
          </div>

          {/* Sessions Table */}
          <section className="glass-card overflow-hidden rounded-2xl">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-sm font-bold text-foreground">
                Login Sessions &amp; Devices
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Active, expired, and revoked sessions with IP, location, browser, and OS details.
              </p>
            </div>

            {details.sessions.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">
                No login sessions recorded yet for this user.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="bg-muted/50 text-[11px] text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Location</th>
                      <th className="px-4 py-3 font-semibold">IP Address</th>
                      <th className="px-4 py-3 font-semibold">Device / Browser / OS</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Last Active</th>
                      <th className="px-4 py-3 font-semibold">Signed In</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {details.sessions.map((session) => (
                      <tr key={session.id} className="hover:bg-muted/25">
                        <td className="px-4 py-3 font-medium text-foreground">
                          {session.location}
                        </td>
                        <td className="px-4 py-3 font-mono text-muted-foreground">
                          {session.ipAddress ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-foreground">
                          {session.deviceType} · {session.browser} on {session.os}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClass(session.status)}`}>
                            {session.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {formatDate(session.lastActiveAt)}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {formatDate(session.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Platform Activity Feed */}
          <section className="glass-card overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <Activity size={15} className="text-primary" />
                  Platform Activity Timeline
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Actions performed by this user (auth, profile, cart, wishlist, browsing, search, checkout &amp; payments).
                </p>
              </div>
              <span className="text-xs text-muted-foreground">
                {details.activities.length} recent events
              </span>
            </div>

            {details.activities.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">
                No platform activity events recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {details.activities.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 px-5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${categoryClass(item.category)}`}>
                          {item.category}
                        </span>
                        <span className="font-semibold text-foreground">{item.description}</span>
                        {item.path && (
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                            {item.path}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {item.location ?? "Unknown location"}
                        {item.ipAddress ? ` · ${item.ipAddress}` : ""}
                        {item.device ? ` · ${item.device}` : ""}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock3 size={12} />
                      {formatDate(item.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
