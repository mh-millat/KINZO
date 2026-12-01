import CouponForm from "@/components/admin/coupons/coupon-form";

type PageProps = {
  params: Promise<{ couponId: string }>;
};

export default async function EditCouponPage({ params }: PageProps) {
  const { couponId } = await params;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Edit Coupon</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Update coupon settings, applicability and validity.
        </p>
      </div>
      <CouponForm couponId={couponId} />
    </div>
  );
}
