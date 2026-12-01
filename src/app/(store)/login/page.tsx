"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { MotionFadeIn } from "@/components/shared/motion-primitives";
import { showError } from "@/lib/sweetalert";

function LoginForm() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const googleError = searchParams.get("error");

    const googleErrorMessages: Record<string, string> = {
        google_not_configured: "Google Login is not configured yet.",
        google_cancelled: "Google Login was cancelled.",
        google_invalid_request: "Google authentication request is invalid. Please try again.",
        google_token_failed: "Google authentication failed. Please try again.",
        google_invalid_token: "Google returned an invalid authentication token.",
        google_verification_failed: "Google account verification failed.",
        account_unavailable: "This account is currently unavailable.",
        google_login_failed: "Google Login failed. Please try again.",
    };
    const googleErrorShown = useRef(false);

    useEffect(() => {
        if (!googleError || googleErrorShown.current) return;

        googleErrorShown.current = true;

        const params = new URLSearchParams(searchParams.toString());
        params.delete("error");
        const remainingQuery = params.toString();

        router.replace(
            remainingQuery ? `/login?${remainingQuery}` : "/login",
            { scroll: false }
        );

        void showError({
            title: "Google Login unsuccessful",
            text: googleErrorMessages[googleError] || "Google Login failed. Please try again.",
        });
    }, [googleError, router, searchParams]);

    async function handleLogin(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setLoading(true);

        let failureMessage = "Login is temporarily unavailable. Please try again.";

        try {
            const response = await fetch("/api/auth/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    email: email.trim().toLowerCase(),
                    password,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data?.success) {
                failureMessage = response.status === 401
                    ? "Email or password is incorrect. Please try again."
                    : "Login is temporarily unavailable. Please try again.";
                throw new Error("LOGIN_FAILED");
            }

            const role = data.user?.role;
            const requestedNext = searchParams.get("next");
            const isAdmin = role === "ADMIN" || role === "OWNER";

            const isAllowedNext =
                typeof requestedNext === "string" &&
                requestedNext.startsWith("/") &&
                !requestedNext.startsWith("//") &&
                (isAdmin
                    ? requestedNext === "/admin" || requestedNext.startsWith("/admin/")
                    : ["/account", "/cart", "/wishlist", "/profile"].includes(requestedNext) || requestedNext.startsWith("/account/"));

            const destination = isAllowedNext
                ? requestedNext
                : isAdmin
                    ? "/admin"
                    : "/";

            router.replace(destination);
            router.refresh();
        } catch {
            await showError({
                title: "Login unsuccessful",
                text: failureMessage,
            });
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="flex min-h-[75vh] items-center justify-center bg-background px-4 py-10 text-foreground">
            <MotionFadeIn className="w-full max-w-md">
                <section className="glass-card rounded-2xl p-6 sm:p-8">
                    <div className="mb-6 text-center">
                        <Link href="/" className="inline-flex items-center gap-2">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary text-sm font-bold text-white shadow-sm">
                                K
                            </span>
                            <span className="text-2xl font-bold tracking-tight">KINZO</span>
                        </Link>

                        <h1 className="mt-4 text-xl font-bold">
                            Welcome Back
                        </h1>

                        <p className="mt-1 text-xs text-muted-foreground">
                            Login to your KINZO account.
                        </p>
                    </div>

                    <form onSubmit={handleLogin} className="space-y-4">
                        <div>
                            <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                                Email Address
                            </label>

                            <input
                                id="email"
                                type="email"
                                autoComplete="email"
                                placeholder="Enter your email"
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                                required
                                maxLength={254}
                                className="w-full rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                        </div>

                        <div>
                            <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                                Password
                            </label>

                            <div className="relative">
                                <input
                                    id="password"
                                    type={showPassword ? "text" : "password"}
                                    autoComplete="current-password"
                                    placeholder="Enter your password"
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    required
                                    maxLength={72}
                                    className="w-full rounded-xl border border-border bg-background/60 px-3.5 py-2.5 pr-16 text-xs outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                                />

                                <button
                                    type="button"
                                    onClick={() => setShowPassword((previous) => !previous)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-primary hover:text-secondary"
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                >
                                    {showPassword ? "Hide" : "Show"}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {loading ? "Logging in..." : "Login"}
                        </button>
                    </form>

                    <div className="my-5 flex items-center gap-3">
                        <div className="h-px flex-1 bg-border" />
                        <span className="text-[11px] text-muted-foreground">OR</span>
                        <div className="h-px flex-1 bg-border" />
                    </div>

                    <a
                        href="/api/auth/google"
                        className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-background/50 px-5 py-2.5 text-xs font-semibold transition hover:border-primary/40 hover:bg-muted"
                    >
                        <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
                            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 4)" />
                            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.72 7.18l7.25 5.62c4.23-3.91 6.67-9.67 6.67-17.27Z" />
                            <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.95 23.95 0 0 0 0 21.56l7.98-6.19Z" transform="translate(0 4)" />
                            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.25-5.62c-2.01 1.35-4.59 2.15-8.66 2.15-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 43.62 14.62 48 24 48Z" transform="translate(0 -4)" />
                        </svg>

                        Continue with Google
                    </a>

                    <p className="mt-5 text-center text-xs text-muted-foreground">
                        Don&apos;t have an account?{" "}
                        <Link href="/register" className="font-semibold text-primary hover:underline">
                            Register
                        </Link>
                    </p>
                </section>
            </MotionFadeIn>
        </main>
    );
}

export default function LoginPage() {
    return (
        <Suspense
            fallback={
                <main className="flex min-h-screen items-center justify-center">
                    <p className="text-xs text-muted-foreground">Loading login...</p>
                </main>
            }
        >
            <LoginForm />
        </Suspense>
    );
}
