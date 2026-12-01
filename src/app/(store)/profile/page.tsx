"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { showConfirm, showError, showSuccess } from "@/lib/sweetalert";
import { UserRound, Mail, Phone, ShieldCheck, CalendarDays, ArrowLeft, LogOut } from "lucide-react";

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

type FormErrors = {
  firstName?: string;
  lastName?: string;
  phone?: string;
};

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [unauthorized, setUnauthorized] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [retryCount, setRetryCount] = useState(0);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    setUnauthorized(false);

    try {
      const response = await fetch("/api/account/profile", {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const data = await response.json().catch(() => null);

      if (response.status === 401) {
        setUnauthorized(true);
        return;
      }

      if (!response.ok || !data?.success || !data?.profile) {
        throw new Error("PROFILE_LOAD_FAILED");
      }

      const current: Profile = data.profile;
      setProfile(current);
      setFirstName(current.firstName ?? "");
      setLastName(current.lastName ?? "");
      setPhone(current.phone ?? "");
    } catch {
      setLoadError("We could not load your profile. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile, retryCount]);

  function validate(): boolean {
    const nextErrors: FormErrors = {};
    const normalizedFirstName = firstName.trim();
    const normalizedLastName = lastName.trim();
    const normalizedPhone = phone.trim();

    if (!normalizedFirstName) {
      nextErrors.firstName = "First name is required.";
    } else if (normalizedFirstName.length > 80) {
      nextErrors.firstName = "First name cannot exceed 80 characters.";
    }

    if (normalizedLastName.length > 80) {
      nextErrors.lastName = "Last name cannot exceed 80 characters.";
    }

    if (
      normalizedPhone &&
      (normalizedPhone.length < 7 || normalizedPhone.length > 20)
    ) {
      nextErrors.phone = "Phone number must contain 7 to 20 characters.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving || !profile || !validate()) return;

    setSaving(true);

    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim() || null,
          phone: phone.trim() || null,
        }),
      });

      const data = await response.json().catch(() => null);

      if (response.status === 401) {
        setUnauthorized(true);
        return;
      }

      if (!response.ok || !data?.success || !data?.profile) {
        const fieldErrors = data?.errors;
        if (fieldErrors) {
          setErrors({
            firstName: fieldErrors.firstName?.[0],
            lastName: fieldErrors.lastName?.[0],
            phone: fieldErrors.phone?.[0],
          });
          return;
        }
        throw new Error("PROFILE_UPDATE_FAILED");
      }

      const updated: Profile = data.profile;
      setProfile(updated);
      setFirstName(updated.firstName ?? "");
      setLastName(updated.lastName ?? "");
      setPhone(updated.phone ?? "");
      setErrors({});

      await showSuccess({
        title: "Profile updated",
        text: "Your account information has been saved successfully.",
      });
    } catch {
      await showError({
        title: "Update unsuccessful",
        text: "We could not save your changes. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }


  async function handleLogout() {
    if (logoutLoading) return;

    const confirmed = await showConfirm({
      title: "Log out of KINZO?",
      text: "You will need to sign in again to access your account.",
      confirmButtonText: "Log out",
      cancelButtonText: "Cancel",
      icon: "warning",
    });

    if (!confirmed) return;

    setLogoutLoading(true);

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        throw new Error("LOGOUT_FAILED");
      }

      await showSuccess({ title: "Logged out successfully" });
      router.replace("/login");
      router.refresh();
    } catch {
      await showError({
        title: "Logout unsuccessful",
        text: "Unable to log out. Please try again.",
      });
      setLogoutLoading(false);
    }
  }
  const inputClass =
    "mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15";

  const errorClass = "mt-1.5 text-xs text-red-600";

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <Link
          href={profile?.role === "ADMIN" || profile?.role === "OWNER" ? "/admin" : "/account"}
          className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          {profile?.role === "ADMIN" || profile?.role === "OWNER"
            ? "Back to Admin Dashboard"
            : "My Orders"}
        </Link>

        <header className="mb-8">
          <p className="text-sm font-medium text-primary">MY ACCOUNT</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            Personal Profile
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Manage your personal information and account details.
          </p>
        </header>

        {loading && (
          <div className="rounded-2xl border border-border bg-card p-12 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <p className="mt-4 text-sm text-muted-foreground">
              Loading your profile...
            </p>
          </div>
        )}

        {!loading && unauthorized && (
          <section className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-muted">
              <UserRound className="h-7 w-7 text-muted-foreground" />
            </div>
            <h2 className="mt-5 text-xl font-semibold">
              Sign in to view your profile
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Log in to manage your KINZO account information.
            </p>
            <Link
              href="/login?next=%2Fprofile"
              className="mt-6 inline-flex rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              Login to your account
            </Link>
          </section>
        )}

        {!loading && loadError && !unauthorized && (
          <section className="rounded-2xl border border-border bg-card p-8 text-center">
            <h2 className="text-lg font-semibold">Unable to load profile</h2>
            <p className="mt-2 text-sm text-muted-foreground">{loadError}</p>
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className="mt-5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              Try Again
            </button>
          </section>
        )}

        {!loading && profile && !unauthorized && (
          <div className="space-y-6">
            <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:p-6">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-primary">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt="Profile avatar"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserRound className="h-8 w-8" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-bold">
                  {[profile.firstName, profile.lastName].filter(Boolean).join(" ")}
                </h2>
                <p className="mt-1 truncate text-sm text-muted-foreground">
                  {profile.email}
                </p>
              </div>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
                <ShieldCheck className="h-3.5 w-3.5" />
                {profile.role}
              </span>
            </section>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-2xl border border-border bg-card p-5 sm:p-7"
            >
              <div className="mb-6">
                <h2 className="text-lg font-bold">Personal information</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Update the information associated with your account.
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="firstName" className="text-sm font-medium">
                    First name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="firstName"
                    name="firstName"
                    autoComplete="given-name"
                    maxLength={80}
                    value={firstName}
                    onChange={(event) => {
                      setFirstName(event.target.value);
                      setErrors((current) => ({ ...current, firstName: undefined }));
                    }}
                    aria-invalid={!!errors.firstName}
                    aria-describedby={errors.firstName ? "firstName-error" : undefined}
                    className={inputClass}
                    required
                  />
                  {errors.firstName && (
                    <p id="firstName-error" className={errorClass}>{errors.firstName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="lastName" className="text-sm font-medium">
                    Last name
                  </label>
                  <input
                    id="lastName"
                    name="lastName"
                    autoComplete="family-name"
                    maxLength={80}
                    value={lastName}
                    onChange={(event) => {
                      setLastName(event.target.value);
                      setErrors((current) => ({ ...current, lastName: undefined }));
                    }}
                    aria-invalid={!!errors.lastName}
                    aria-describedby={errors.lastName ? "lastName-error" : undefined}
                    className={inputClass}
                  />
                  {errors.lastName && (
                    <p id="lastName-error" className={errorClass}>{errors.lastName}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="email" className="text-sm font-medium">
                    Email address
                  </label>
                  <div className="relative mt-2">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="email"
                      type="email"
                      value={profile.email}
                      readOnly
                      className={`${inputClass} mt-0 cursor-not-allowed pl-11 opacity-75`}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Email address cannot be changed here.
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="phone" className="text-sm font-medium">
                    Phone number
                  </label>
                  <div className="relative mt-2">
                    <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      maxLength={20}
                      value={phone}
                      onChange={(event) => {
                        setPhone(event.target.value);
                        setErrors((current) => ({ ...current, phone: undefined }));
                      }}
                      aria-invalid={!!errors.phone}
                      aria-describedby={errors.phone ? "phone-error" : undefined}
                      placeholder="Enter your phone number"
                      className={`${inputClass} mt-0 pl-11`}
                    />
                  </div>
                  {errors.phone && (
                    <p id="phone-error" className={errorClass}>{errors.phone}</p>
                  )}
                </div>
              </div>

              <div className="mt-7 flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  Your account information is kept private.
                </p>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? "Saving changes..." : "Save changes"}
                </button>
              </div>
            </form>

            <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <h2 className="text-base font-bold">Account details</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted">
                    <ShieldCheck className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Account role</p>
                    <p className="mt-0.5 text-sm font-semibold">{profile.role}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted">
                    <CalendarDays className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Member since</p>
                    <p className="mt-0.5 text-sm font-semibold">
                      {new Date(profile.createdAt).toLocaleDateString("en-BD", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <h2 className="text-base font-bold">Sign out</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Securely end your current session on this device.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={logoutLoading}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/30 px-5 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" />
                {logoutLoading ? "Logging out..." : "Logout"}
              </button>
            </section>
            <div className="flex flex-wrap gap-3 text-sm">
              <Link href="/account" className="font-medium text-primary hover:underline">
                View my orders
              </Link>
              <Link href="/" className="font-medium text-primary hover:underline">
                Continue shopping
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}


