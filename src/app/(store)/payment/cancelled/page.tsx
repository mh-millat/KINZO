
import Link from "next/link";

export default function PaymentCancelledPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-lg">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-orange-100 text-orange-600">
          <span className="text-4xl font-bold">!</span>
        </div>

        <h1 className="mt-6 text-2xl font-bold">
          Payment Cancelled
        </h1>

        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          You cancelled the payment process. Your payment was not completed.
          You can return to your orders and try again.
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <Link
            href="/account/orders"
            className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            View My Orders
          </Link>

          <Link
            href="/"
            className="rounded-xl border border-border px-5 py-3 text-sm font-semibold transition hover:bg-muted"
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
