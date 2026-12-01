import Link from "next/link";

export default function PaymentSuccessPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-lg">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100 text-green-600">
          <span className="text-4xl">✓</span>
        </div>

        <h1 className="mt-6 text-2xl font-bold">
          Payment Successful!
        </h1>

        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Your payment has been received. Thank you for shopping with KINZO.
          Your order is being processed.
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <Link
            href="/account/orders"
            className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
          >
            View My Orders
          </Link>

          <Link
            href="/"
            className="rounded-xl border border-border px-5 py-3 text-sm font-semibold"
          >
            Continue Shopping
          </Link>
        </div>

        <p className="mt-6 text-xs text-muted-foreground">
          Thank you for choosing KINZO.
        </p>
      </section>
    </main>
  );
}