import { notFound } from "next/navigation";
import { getStoreProductDetails } from "@/lib/store/product-detail.service";
import ProductDetailsClient from "@/components/store/product/product-details-client";

export const dynamic = "force-dynamic";

export default async function ProductDetailsPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;

    const product = await getStoreProductDetails(slug);

    if (!product) {
        notFound();
    }

    return <ProductDetailsClient product={product} />;
}
