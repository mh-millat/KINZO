"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldMinus,
  ShieldPlus,
  Users,
} from "lucide-react";
import { showConfirm, showError, showSuccess } from "@/lib/sweetalert";

type AdminRow = {
  id: string;
  firstName: string;
  lastName: string | null;
  name: string;
  email: string;
  phone: string | null;
  status: string;
  createdAt: string;
  lastLoginAt: string | null;
};

type AdminListResponse = {
  success: boolean;
  message?: string;
  data: {
    data: AdminRow[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
};

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function AdminManagementPage() {
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [members, setMembers] = useState<AdminRow[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [memberBusyId, setMemberBusyId] = useState('');

  const loadAdmins = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
      });
      if (search) params.set("search", search);

      const response = await fetch(
        `/api/admin/admins?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );
      const result = (await response.json()) as AdminListResponse;

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load admins");
      }

      setAdmins(result.data.data);
      setTotal(result.data.pagination.total);
      setTotalPages(result.data.pagination.totalPages);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, search]);

  useEffect(() => {
    void loadAdmins();
  }, [loadAdmins]);

  const loadMembers = useCallback(async () => {
    setMembersLoading(true);
    try {
      const response = await fetch('/api/admin/admins/members?limit=100', { cache: 'no-store' });
      const result = await response.json() as AdminListResponse;
      if (!response.ok || !result.success) throw new Error(result.message || 'Failed to load members');
      setMembers(result.data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load members');
    } finally {
      setMembersLoading(false);
    }
  }, []);

  useEffect(() => { void loadMembers(); }, [loadMembers]);

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const updateRole = async (admin: AdminRow) => {
    const confirmed = await showConfirm({
      title: "Remove admin access?",
      text: `Remove admin access from ${admin.name || admin.email}? They will be signed out from all active sessions.`,
      confirmButtonText: "Remove admin",
      cancelButtonText: "Cancel",
      icon: "warning",
    });

    if (!confirmed) return;

    setBusyId(admin.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `/api/admin/admins/${admin.id}/role`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ role: "MEMBER" }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update admin role");
      }

      setNotice("Admin access removed. Their active sessions were revoked.");
      await showSuccess({
        title: "Admin access removed",
        text: "All active sessions were revoked.",
      });
      await loadAdmins(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError({ title: "Role update failed", text: msg });
    } finally {
      setBusyId("");
    }
  };

  const promoteMember = async (member: AdminRow) => {
    if (member.status !== "ACTIVE") return;
    const confirmed = await showConfirm({
      title: "Grant admin access?",
      text: `Grant admin access to ${member.name || member.email}? All active sessions will be revoked.`,
      confirmButtonText: "Grant admin",
      cancelButtonText: "Cancel",
      icon: "question",
    });
    if (!confirmed) return;
    setMemberBusyId(member.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/admins/${member.id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "ADMIN" }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to promote member");
      setNotice("Member promoted to admin. All active sessions were revoked.");
      await showSuccess({
        title: "Admin access granted",
        text: "All active sessions were revoked.",
      });
      await Promise.all([loadAdmins(true), loadMembers()]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError({ title: "Promotion failed", text: msg });
    } finally {
      setMemberBusyId("");
    }
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            href="/admin"
            className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <h1 className="text-2xl font-semibold tracking-tight">
                Admin Management
              </h1>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage administrator access and permissions.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadAdmins(true)}
          disabled={refreshing || loading}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Total administrators</p>
            <Users className="h-5 w-5 text-primary" />
          </div>
          <p className="mt-3 text-3xl font-semibold tabular-nums">{total}</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Access control</p>
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-3 text-sm font-medium">OWNER protected</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Only owners can grant or remove admin access.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Administrators</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Search and manage existing admin accounts.
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex w-full gap-2 sm:max-w-sm">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Name, email or phone"
                maxLength={100}
                className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-primary"
              />
            </div>
            <button
              type="submit"
              className="h-10 rounded-xl bg-primary px-4 text-sm font-medium text-white transition hover:opacity-90"
            >
              Search
            </button>
          </form>
        </div>

        {error && (
          <div className="m-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {notice && (
          <div className="m-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600">
            {notice}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-48 items-center justify-center text-sm text-muted-foreground">
            Loading administrators...
          </div>
        ) : admins.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center px-4 text-center">
            <ShieldCheck className="h-9 w-9 text-muted-foreground/50" />
            <p className="mt-3 font-medium">No administrators found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try another search or promote a member from customer management.
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-border">
              {admins.map((admin) => (
                <div
                  key={admin.id}
                  className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium">
                        {admin.name || "Unnamed user"}
                      </p>
                      <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
                        ADMIN
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                          admin.status === "ACTIVE"
                            ? "bg-emerald-500/10 text-emerald-600"
                            : "bg-red-500/10 text-red-600"
                        }`}
                      >
                        {admin.status}
                      </span>
                    </div>
                    <p className="mt-1 break-all text-sm text-muted-foreground">
                      {admin.email}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {admin.phone && <span>{admin.phone}</span>}
                      <span>Joined {formatDate(admin.createdAt)}</span>
                      <span>Last login {formatDate(admin.lastLoginAt)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void updateRole(admin)}
                    disabled={busyId === admin.id || admin.status !== "ACTIVE"}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-red-500/30 px-3 text-sm font-medium text-red-600 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ShieldMinus className="h-4 w-4" />
                    {busyId === admin.id ? "Updating..." : "Remove admin"}
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                {total === 0 ? 0 : (page - 1) * 20 + 1}–{Math.min(page * 20, total)} of {total}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1 || loading}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 text-sm disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <span className="px-2 text-sm tabular-nums">
                  {page} / {Math.max(totalPages, 1)}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  disabled={page >= totalPages || loading}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 text-sm disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border p-4">
          <div>
            <h2 className="font-semibold">Active Members</h2>
            <p className="mt-1 text-xs text-muted-foreground">Promote active member accounts to administrators.</p>
          </div>
          <span className="text-sm text-muted-foreground">{members.length} loaded</span>
        </div>
        {membersLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Loading members...</div>
        ) : members.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">No members found.</div>
        ) : (
          <div className="divide-y divide-border">
            {members.map((member) => (
              <div key={member.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{member.name || "Unnamed member"}</p>
                  <p className="truncate text-sm text-muted-foreground">{member.email}</p>
                  <p className="text-xs text-muted-foreground">{member.phone || "No phone"} · {member.status}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void promoteMember(member)}
                  disabled={memberBusyId === member.id || member.status !== "ACTIVE"}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-primary/30 px-3 text-sm font-medium text-primary hover:bg-primary/10 disabled:opacity-40"
                >
                  <ShieldPlus className="h-4 w-4" />
                  {memberBusyId === member.id ? "Updating..." : "Promote to Admin"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
      <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
        <div className="flex items-start gap-2">
          <ShieldPlus className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p>
            To grant admin access, open Customers, find an active member, and
            promote that account. Role changes revoke all existing sessions.
          </p>
        </div>
      </div>
    </div>
  );
}
