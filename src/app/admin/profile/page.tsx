"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { MotionFadeIn } from "@/components/shared/motion-primitives";
import { showConfirm, showError, showSuccess } from "@/lib/sweetalert";

type Profile = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  role: string;
  createdAt: string;
  updatedAt: string;
};

type AuditRow = {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string;
  description: string;
  createdAt: string;
};

function formatDate(value: string) {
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

function getRoleBadgeClass(role: string) {
  if (role === "OWNER") {
    return "border-secondary/35 bg-secondary/15 text-secondary";
  }
  if (role === "ADMIN") {
    return "border-primary/35 bg-primary/15 text-primary";
  }
  return "border-border bg-muted text-muted-foreground";
}

export default function AdminProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [error, setError] = useState("");
  const [auditLogs, setAuditLogs] = useState<AuditRow[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/account/profile", {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const data = await response.json().catch(() => null);
      if (response.status === 401) {
        router.replace("/login?next=%2Fadmin%2Fprofile");
        return;
      }

      if (!response.ok || !data?.success || !data?.profile) {
        throw new Error(data?.message || "Could not load profile.");
      }

      const current: Profile = data.profile;
      setProfile(current);
      setFirstName(current.firstName ?? "");
      setLastName(current.lastName ?? "");
      setPhone(current.phone ?? "");

      if (current.role === "OWNER") {
        setAuditLoading(true);
        try {
          const auditRes = await fetch("/api/admin/security/audit?limit=8", {
            method: "GET",
            headers: { Accept: "application/json" },
            cache: "no-store",
          });
          const auditData = await auditRes.json().catch(() => null);
          if (auditRes.ok && auditData?.success && Array.isArray(auditData?.data?.data)) {
            setAuditLogs(auditData.data.data);
          }
        } finally {
          setAuditLoading(false);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load profile.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !profile) return;

    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedFirst || trimmedFirst.length > 80) {
      await showError({ title: "Invalid first name", text: "First name must be 1–80 characters." });
      return;
    }

    if (trimmedPhone && (trimmedPhone.length < 7 || trimmedPhone.length > 20)) {
      await showError({ title: "Invalid phone", text: "Phone must be 7–20 characters." });
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          firstName: trimmedFirst,
          lastName: trimmedLast || null,
          phone: trimmedPhone || null,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success || !data?.profile) {
        throw new Error(data?.message || "Could not update profile.");
      }

      setProfile(data.profile);
      await showSuccess({ title: "Profile updated" });
    } catch (err) {
      await showError({
        title: "Update failed",
        text: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout(endpoint: "/api/auth/logout" | "/api/auth/logout-all") {
    if (logoutLoading) return;

    if (endpoint === "/api/auth/logout-all") {
      const confirmed = await showConfirm({
        title: "Log out other devices?",
        text: "All other active sessions will be revoked while this session stays signed in.",
        confirmButtonText: "Revoke other sessions",
        cancelButtonText: "Cancel",
        icon: "warning",
      });
      if (!confirmed) return;
    }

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
        await showSuccess({ title: "Other sessions revoked" });
      } else {
        router.replace("/login");
        router.refresh();
      }
    } catch {
      await showError({ title: "Action failed", text: "Please try again." });
    } finally {
      setLogoutLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl py-16 text-center text-xs text-muted-foreground">
        <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-primary" />
        Loading profile...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <div className="glass-card rounded-2xl p-6 text-center">
          <p className="text-sm font-semibold text-foreground">Unable to load profile</p>
          <p className="mt-1 text-xs text-muted-foreground">{error || "Please try again."}</p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
          >
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      </div>
    );
  }

  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(" ") || "KINZO User";
  const initials = fullName
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <MotionFadeIn>
        <section className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary text-lg font-bold text-white shadow-sm">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight sm:text-xl">{fullName}</h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getRoleBadgeClass(
                    profile.role,
                  )}`}
                >
                  <ShieldCheck size={12} />
                  {profile.role}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{profile.email}</p>
            </div>
          </div>

          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-medium text-foreground transition hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
          >
            <ArrowLeft size={14} />
            Back to Dashboard
          </Link>
        </section>
      </MotionFadeIn>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <MotionFadeIn delay={0.05}>
          <section className="glass-card rounded-2xl p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <UserRound size={16} className="text-primary" />
              <h2 className="text-sm font-semibold">Account & Contact Details</h2>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="admin-first-name" className="mb-1.5 block text-[11px] font-medium text-muted-foreground">
                    First name
                  </label>
                  <input
                    id="admin-first-name"
                    required
                    maxLength={80}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label htmlFor="admin-last-name" className="mb-1.5 block text-[11px] font-medium text-muted-foreground">
                    Last name
                  </label>
                  <input
                    id="admin-last-name"
                    maxLength={80}
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    <Mail size={12} /> Email address
                  </label>
                  <input
                    disabled
                    value={profile.email}
                    className="w-full cursor-not-allowed rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
                  />
                </div>
                <div>
                  <label htmlFor="admin-phone" className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    <Phone size={12} /> Phone number
                  </label>
                  <input
                    id="admin-phone"
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-secondary disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </MotionFadeIn>

        <MotionFadeIn delay={0.1}>
          <section className="glass-card flex h-full flex-col justify-between rounded-2xl p-5 sm:p-6">
            <div>
              <div className="mb-4 flex items-center gap-2">
                <ShieldCheck size={16} className="text-secondary" />
                <h2 className="text-sm font-semibold">Security & Session Controls</h2>
              </div>

              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <dt className="text-muted-foreground">Account ID</dt>
                  <dd className="font-mono text-[11px] text-foreground">{profile.id}</dd>
                </div>
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <CalendarDays size={12} /> Member since
                  </dt>
                  <dd className="text-foreground">{formatDate(profile.createdAt)}</dd>
                </div>
                <div className="flex items-center justify-between pb-1">
                  <dt className="text-muted-foreground">Last updated</dt>
                  <dd className="text-foreground">{formatDate(profile.updatedAt)}</dd>
                </div>
              </dl>
            </div>

            <div className="mt-5 space-y-2 border-t border-border pt-4">
              <button
                type="button"
                disabled={logoutLoading}
                onClick={() => void handleLogout("/api/auth/logout-all")}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-secondary/35 bg-secondary/10 px-4 py-2 text-xs font-semibold text-secondary transition hover:bg-secondary hover:text-white disabled:opacity-50"
              >
                <ShieldCheck size={14} />
                Revoke Other Sessions
              </button>
              <button
                type="button"
                disabled={logoutLoading}
                onClick={() => void handleLogout("/api/auth/logout")}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2 text-xs font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
              >
                <LogOut size={14} />
                Sign Out Current Session
              </button>
            </div>
          </section>
        </MotionFadeIn>
      </div>

      <MotionFadeIn delay={0.14}>
        <section className="glass-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Recent Activity & Audit Log</h2>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {profile.role === "OWNER"
                  ? "Latest administrative and security events"
                  : "Audit log details are restricted to OWNER accounts"}
              </p>
            </div>
            {profile.role === "OWNER" && (
              <Link
                href="/admin/security"
                className="text-xs font-semibold text-primary transition hover:text-secondary"
              >
                View full log
              </Link>
            )}
          </div>

          {profile.role !== "OWNER" ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
              Signed in as <span className="font-semibold text-primary">{profile.role}</span>. Contact an OWNER to review global audit logs.
            </div>
          ) : auditLoading ? (
            <p className="py-6 text-center text-xs text-muted-foreground">Loading audit logs...</p>
          ) : auditLogs.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">No recent audit events recorded.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="bg-muted/60 text-[11px] text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Action</th>
                    <th className="px-3 py-2.5 font-medium">Resource</th>
                    <th className="px-3 py-2.5 font-medium">Description</th>
                    <th className="px-3 py-2.5 text-right font-medium">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="transition-colors hover:bg-muted/30">
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                          {log.action}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-muted-foreground">
                        {log.resourceType}
                      </td>
                      <td className="max-w-xs truncate px-3 py-2.5 text-foreground">
                        {log.description}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right text-muted-foreground">
                        {formatDate(log.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </MotionFadeIn>
    </div>
  );
}
