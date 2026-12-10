"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  Users,
  XCircle,
} from "lucide-react";

type CustomerRow = {
  id: string;
  firstName: string;
  lastName: string | null;
  name: string;
  email: string;
  phone: string | null;
  role: "MEMBER" | "ADMIN" | "OWNER";
  status: "ACTIVE" | "SUSPENDED";
  emailVerified: boolean;
  phoneVerified: boolean;
  avatarUrl: string | null;
  createdAt: string;
  lastLoginAt: string | null;
};

type CustomerSummary = {
  total: number;
  active: number;
  suspended: number;
  verified: number;
};

type CustomersResponse = {
  success: boolean;
  message?: string;
  data: {
    data: CustomerRow[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    summary: CustomerSummary;
  };
};

const emptySummary: CustomerSummary = {
  total: 0,
  active: 0,
  suspended: 0,
  verified: 0,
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

function roleBadgeClass(role: CustomerRow["role"]) {
  if (role === "OWNER") return "border border-secondary/40 bg-secondary/20 text-secondary";
  if (role === "ADMIN") return "border border-primary/40 bg-primary/15 text-primary";
  return "border border-border bg-muted text-muted-foreground";
}

function statusClass(status: CustomerRow["status"]) {
  return status === "ACTIVE"
    ? "bg-emerald-500/10 text-emerald-600"
    : "bg-red-500/10 text-red-600";
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [summary, setSummary] = useState<CustomerSummary>(emptySummary);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [status, setStatus] = useState("");
  const [verification, setVerification] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadCustomers = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
      });

      if (search) params.set("search", search);
      if (roleFilter) params.set("role", roleFilter);
      if (status) params.set("status", status);
      if (verification) params.set("verification", verification);
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);

      const response = await fetch(
        `/api/admin/customers?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = (await response.json().catch(() => null)) as
        | CustomersResponse
        | null;

      if (!response.ok || !result?.success || !result.data) {
        throw new Error(result?.message || "Unable to load customers.");
      }

      setCustomers(Array.isArray(result.data.data) ? result.data.data : []);
      setSummary(result.data.summary ?? emptySummary);
      setTotal(result.data.pagination?.total ?? 0);
      setTotalPages(result.data.pagination?.totalPages ?? 0);
    } catch {
      setError("We couldn't load customers right now. Please try again.");
      setCustomers([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, search, roleFilter, status, verification, fromDate, toDate]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  function applySearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function updateFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setPage(1);
  }

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setRoleFilter("");
    setStatus("");
    setVerification("");
    setFromDate("");
    setToDate("");
    setPage(1);
  }

  const hasFilters = Boolean(
    search || roleFilter || status || verification || fromDate || toDate
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Users &amp; Access</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Manage Users</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            View all registered users, roles, email addresses, and click the Eye button to inspect access location &amp; activity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadCustomers(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={refreshing ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total customers", value: summary.total, icon: Users },
          { label: "Active", value: summary.active, icon: CheckCircle2 },
          { label: "Suspended", value: summary.suspended, icon: XCircle },
          { label: "Fully verified", value: summary.verified, icon: ShieldCheck },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-2xl border border-border bg-card p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{item.label}</p>
                <Icon size={17} className="shrink-0 text-muted-foreground" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums">
                {loading ? "—" : item.value.toLocaleString("en-BD")}
              </p>
            </div>
          );
        })}
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="space-y-4 border-b border-border p-4">
          <div>
            <h2 className="font-semibold">All customers</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Search and filter registered customer accounts.
            </p>
          </div>

          <form
            onSubmit={applySearch}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Customer name, email or phone..."
                aria-label="Search customers"
                maxLength={100}
                className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              <Search size={15} />
              Search
            </button>
          </form>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <select
              value={roleFilter}
              onChange={(event) => updateFilter(setRoleFilter, event.target.value)}
              aria-label="Filter by user role"
              className="h-10 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
            >
              <option value="">All roles</option>
              <option value="MEMBER">Member</option>
              <option value="ADMIN">Admin</option>
              <option value="OWNER">Owner</option>
            </select>

            <select
              value={status}
              onChange={(event) => updateFilter(setStatus, event.target.value)}
              aria-label="Filter by account status"
              className="h-10 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
            >
              <option value="">All account statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>

            <select
              value={verification}
              onChange={(event) =>
                updateFilter(setVerification, event.target.value)
              }
              aria-label="Filter by verification"
              className="h-10 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
            >
              <option value="">All verification states</option>
              <option value="VERIFIED">Fully verified</option>
              <option value="UNVERIFIED">Not fully verified</option>
            </select>

            <label className="relative">
              <span className="sr-only">Registered from date</span>
              <CalendarDays
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(event) =>
                  updateFilter(setFromDate, event.target.value)
                }
                aria-label="Customers registered from date"
                className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-2 text-sm outline-none focus:border-primary"
              />
            </label>

            <label className="relative">
              <span className="sr-only">Registered to date</span>
              <CalendarDays
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(event) =>
                  updateFilter(setToDate, event.target.value)
                }
                aria-label="Customers registered to date"
                className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-2 text-sm outline-none focus:border-primary"
              />
            </label>
          </div>

          {hasFilters && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {error ? (
          <div
            role="alert"
            className="m-4 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-600"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => void loadCustomers()}
              className="mt-2 font-semibold underline underline-offset-2"
            >
              Try again
            </button>
          </div>
        ) : loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-center">
            <RefreshCw
              size={24}
              className="animate-spin text-muted-foreground"
            />
            <p className="text-sm text-muted-foreground">
              Loading customers...
            </p>
          </div>
        ) : customers.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
              <UserRound size={26} className="text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-semibold">
              {total === 0 && !hasFilters
                ? "No customers yet"
                : "No matching customers"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {total === 0 && !hasFilters
                ? "Customer accounts will appear here when people register."
                : "Try changing your search or filters to find a customer."}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-lg px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/10"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">User &amp; Email</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Contact &amp; Last Login</th>
                    <th className="px-4 py-3 font-semibold">Verification</th>
                    <th className="px-4 py-3 font-semibold">Account status</th>
                    <th className="px-4 py-3 font-semibold">Registered</th>
                    <th className="px-4 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {customers.map((customer) => (
                    <tr
                      key={customer.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold">{customer.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {customer.email}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${roleBadgeClass(customer.role ?? "MEMBER")}`}>
                          {customer.role ?? "MEMBER"}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-medium">
                          {customer.phone || "No phone added"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Last login: {formatDate(customer.lastLoginAt)}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex flex-col gap-1 text-xs">
                          <span className="inline-flex items-center gap-1.5">
                            {customer.emailVerified ? (
                              <CheckCircle2
                                size={13}
                                className="text-emerald-600"
                              />
                            ) : (
                              <XCircle size={13} className="text-muted-foreground" />
                            )}
                            Email
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            {customer.phoneVerified ? (
                              <CheckCircle2
                                size={13}
                                className="text-emerald-600"
                              />
                            ) : (
                              <XCircle size={13} className="text-muted-foreground" />
                            )}
                            Phone
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(customer.status)}`}
                        >
                          {customer.status}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-sm text-muted-foreground">
                        {formatDate(customer.createdAt)}
                      </td>

                      <td className="px-4 py-4">
                        <Link
                          href={`/admin/customers/${encodeURIComponent(customer.id)}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold transition-colors hover:bg-muted"
                        >
                          <Eye size={14} />
                          Details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p className="text-xs text-muted-foreground">
                Showing{" "}
                {total === 0 ? 0 : (page - 1) * 20 + 1}–
                {Math.min(page * 20, total)} of{" "}
                {total.toLocaleString("en-BD")} customers
              </p>

              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <span className="text-xs text-muted-foreground">
                  Page {page} of {Math.max(totalPages, 1)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPage((current) => Math.max(1, current - 1))
                  }
                  disabled={page <= 1 || loading}
                  aria-label="Previous page"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPage((current) => Math.min(totalPages, current + 1))
                  }
                  disabled={page >= totalPages || loading}
                  aria-label="Next page"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
