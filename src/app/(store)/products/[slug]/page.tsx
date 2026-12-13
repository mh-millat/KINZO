import { notFound } from "next/navigation";
import { getStoreProductDetails } from "@/lib/store/product-detail.service";
import ProductDetailsClient from "@/components/store/product/product-details-client";

export const dynamic = "force-dynamic";

export default async function ProductDetailsPage({
    params,
    searchParams,
}: {
    params: Promise<{ slug: string }>;
    searchParams: Promise<{ focus?: string }>;
}) {
    const [{ slug }, query] = await Promise.all([params, searchParams]);

    const product = await getStoreProductDetails(slug);

    if (!product) {
        notFound();
    }

    return <ProductDetailsClient product={product} focusBuy={query.focus === "buy"} />;
}
