"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, RefreshCw, Search, ShieldCheck } from "lucide-react";

type AuditRow = {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string;
  description: string;
  actor: { name: string; email: string } | null;
  metadata: {
    previousRole: string | null;
    newRole: string | null;
    revokedSessionCount: number | string | null;
  };
  createdAt: string;
};

type AuditResponse = {
  success: boolean;
  message?: string;
  data: {
    data: AuditRow[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  };
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  }).format(date);
}

export default function SecurityGovernancePage() {
  const [items, setItems] = useState<AuditRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (search) params.set("search", search);
      if (action) params.set("action", action);

      const response = await fetch(`/api/admin/security/audit?${params}`, {
        method: "GET",
        cache: "no-store",
      });
      const result = (await response.json()) as AuditResponse;
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load audit logs");
      }
      setItems(result.data.data);
      setTotal(result.data.pagination.total);
      setTotalPages(result.data.pagination.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load audit logs");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, search, action]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  function applySearch() {
    setPage(1);
    setSearch(searchInput.trim());
  }

  function changeAction(value: string) {
    setPage(1);
    setAction(value);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin" className="rounded-xl border border-border p-2 text-muted-foreground transition hover:bg-muted" aria-label="Back to dashboard">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Security Governance</h1>
            <p className="mt-1 text-sm text-muted-foreground">Review administrative security and role-change activity</p>
          </div>
        </div>
        <button type="button" onClick={() => void loadLogs(true)} disabled={refreshing || loading} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted disabled:opacity-50">
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[1fr_220px]">
        <form onSubmit={(event) => { event.preventDefault(); applySearch(); }} className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search action, description or resource..." className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3 text-sm text-foreground outline-none focus:border-primary" />
          </div>
          <button type="submit" className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white">Search</button>
        </form>
        <select value={action} onChange={(event) => changeAction(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary">
          <option value="">All actions</option>
          <option value="OWNER_BOOTSTRAPPED">Owner bootstrapped</option>
          <option value="ADMIN_ROLE_GRANTED">Admin role granted</option>
          <option value="ADMIN_ROLE_REVOKED">Admin role revoked</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <ShieldCheck size={18} className="text-primary" /> Audit activity
        </div>
        <p className="text-sm text-muted-foreground">{total.toLocaleString()} records</p>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-600">{error}</div>}

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {loading ? (
          <p className="p-8 text-center text-sm text-muted-foreground">Loading audit activity...</p>
        ) : items.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No audit records found.</p>
        ) : (
          <div className="divide-y divide-border">
            {items.map((item) => (
              <article key={item.id} className="space-y-2 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{item.action.replaceAll("_", " ")}</span>
                  <time className="text-xs text-muted-foreground">{formatDate(item.createdAt)}</time>
                </div>
                <p className="text-sm font-medium text-foreground">{item.description || "Administrative activity"}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>Actor: {item.actor?.name || "Unknown"}{item.actor?.email ? ` (${item.actor.email})` : ""}</span>
                  <span>Resource: {item.resourceType} / {item.resourceId || "—"}</span>
                </div>
                {(item.metadata.previousRole || item.metadata.newRole || item.metadata.revokedSessionCount !== null) && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {item.metadata.previousRole && <span>Previous role: {item.metadata.previousRole}</span>}
                    {item.metadata.newRole && <span>New role: {item.metadata.newRole}</span>}
                    {item.metadata.revokedSessionCount !== null && <span>Sessions revoked: {item.metadata.revokedSessionCount}</span>}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">Page {page} of {Math.max(totalPages, 1)}</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || loading} className="rounded-xl border border-border p-2 text-foreground hover:bg-muted disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={18} /></button>
          <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages || loading} className="rounded-xl border border-border p-2 text-foreground hover:bg-muted disabled:opacity-40" aria-label="Next page"><ChevronRight size={18} /></button>
        </div>
      </div>
    </div>
  );
}