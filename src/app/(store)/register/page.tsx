
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { showError } from "@/lib/sweetalert";

export default function RegisterPage() {
    const router = useRouter();

    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    async function handleRegister(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setLoading(true);

        let failureMessage = "Registration is temporarily unavailable. Please try again."

        try {
            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    firstName: firstName.trim(),
                    lastName: lastName.trim(),
                    email: email.trim().toLowerCase(),
                    phone: phone.trim(),
                    password,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data?.success) {
                failureMessage = response.status === 409
                    ? "An account with this email may already exist. Try logging in."
                    : "Registration failed. Please check your information and try again."; 
                throw new Error("REGISTRATION_FAILED");
            }

            router.replace("/account/orders");
            router.refresh();
        } catch {
            await showError({
                title: "Registration unsuccessful",
                text: failureMessage,
            });
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="flex min-h-[75vh] items-center justify-center bg-background px-4 py-12 text-foreground">
            <section className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-lg sm:p-8">
                <div className="mb-8 text-center">
                    <Link href="/" className="text-3xl font-bold tracking-tight">
                        KINZO
                    </Link>

                    <h1 className="mt-6 text-2xl font-bold">
                        Create Account
                    </h1>

                    <p className="mt-2 text-sm text-muted-foreground">
                        Join KINZO and start shopping.
                    </p>
                </div>

                <form onSubmit={handleRegister} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label htmlFor="firstName" className="mb-2 block text-sm font-medium">
                                First Name
                            </label>
                            <input
                                id="firstName"
                                type="text"
                                autoComplete="given-name"
                                placeholder="First name"
                                value={firstName}
                                onChange={(event) => setFirstName(event.target.value)}
                                required
                                maxLength={80}
                                className="w-full rounded-lg border border-border bg-background px-3 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                        </div>

                        <div>
                            <label htmlFor="lastName" className="mb-2 block text-sm font-medium">
                                Last Name
                            </label>
                            <input
                                id="lastName"
                                type="text"
                                autoComplete="family-name"
                                placeholder="Last name"
                                value={lastName}
                                onChange={(event) => setLastName(event.target.value)}
                                maxLength={80}
                                className="w-full rounded-lg border border-border bg-background px-3 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="email" className="mb-2 block text-sm font-medium">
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
                            className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                        />
                    </div>

                    <div>
                        <label htmlFor="phone" className="mb-2 block text-sm font-medium">
                            Phone Number <span className="text-muted-foreground">(Optional)</span>
                        </label>
                        <input
                            id="phone"
                            type="tel"
                            autoComplete="tel"
                            placeholder="01XXXXXXXXX"
                            value={phone}
                            onChange={(event) => setPhone(event.target.value)}
                            maxLength={20}
                            className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                        />
                    </div>

                    <div>
                        <label htmlFor="password" className="mb-2 block text-sm font-medium">
                            Password
                        </label>

                        <div className="relative">
                            <input
                                id="password"
                                type={showPassword ? "text" : "password"}
                                autoComplete="new-password"
                                placeholder="Create a password"
                                value={password}
                                onChange={(event) => setPassword(event.target.value)}
                                required
                                minLength={8}
                                maxLength={72}
                                className="w-full rounded-lg border border-border bg-background px-4 py-3 pr-16 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                            />

                            <button
                                type="button"
                                onClick={() => setShowPassword((previous) => !previous)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-primary hover:opacity-70"
                                aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                                {showPassword ? "Hide" : "Show"}
                            </button>
                        </div>

                        <p className="mt-1 text-xs text-muted-foreground">
                            Password must contain at least 8 characters.
                        </p>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {loading ? "Creating account..." : "Create Account"}
                    </button>
                </form>

                <div className="my-6 flex items-center gap-3">
                    <div className="h-px flex-1 bg-border" />
                    <span className="text-xs text-muted-foreground">OR</span>
                    <div className="h-px flex-1 bg-border" />
                </div>

                <a
                    href="/api/auth/google"
                    className="flex w-full items-center justify-center gap-3 rounded-lg border border-border bg-background px-5 py-3 text-sm font-semibold transition hover:bg-muted"
                >
                    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 4)" />
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.72 7.18l7.25 5.62c4.23-3.91 6.67-9.67 6.67-17.27Z" />
                        <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.95 23.95 0 0 0 0 21.56l7.98-6.19Z" transform="translate(0 4)" />
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.25-5.62c-2.01 1.35-4.59 2.15-8.66 2.15-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 43.62 14.62 48 24 48Z" transform="translate(0 -4)" />
                    </svg>

                    Continue with Google
                </a>

                <p className="mt-6 text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <Link href="/login" className="font-semibold text-primary hover:underline">
                        Login
                    </Link>
                </p>
            </section>
        </main>
    );
}

