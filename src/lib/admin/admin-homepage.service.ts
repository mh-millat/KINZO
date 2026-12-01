import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection } from "@/lib/database";

export type HomepageBanner = {
  _id: ObjectId;
  title: string;
  subtitle: string;
  imageUrl: string;
  imagePublicId: string;
  imageAlt: string;
  ctaLabel: string;
  ctaUrl: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

type HomepageSettings = Document & {
  _id: "top-selling";
  productIds: ObjectId[];
  updatedAt: Date;
};

export class HomepageManagementError extends Error {
  constructor(
    message: string,
    public statusCode = 400,
  ) {
    super(message);
    this.name = "HomepageManagementError";
  }
}

function toBannerResponse(banner: HomepageBanner) {
  return {
    ...banner,
    _id: banner._id.toString(),
  };
}

export async function getAdminBanners() {
  const collection = await getCollection<HomepageBanner>("store_banners");
  const banners = await collection.find({}).sort({ sortOrder: 1, createdAt: -1 }).toArray();
  return banners.map(toBannerResponse);
}

export async function getActiveHomepageBanners() {
  const collection = await getCollection<HomepageBanner>("store_banners");
  const banners = await collection
    .find({ isActive: true })
    .sort({ sortOrder: 1, createdAt: -1 })
    .limit(10)
    .toArray();

  return banners.map(toBannerResponse);
}

export async function createHomepageBanner(
  input: Omit<HomepageBanner, "_id" | "createdAt" | "updatedAt">,
) {
  const collection = await getCollection<HomepageBanner>("store_banners");
  const now = new Date();

  const banner: HomepageBanner = {
    ...input,
    _id: new ObjectId(),
    createdAt: now,
    updatedAt: now,
  };

  await collection.insertOne(banner);
  return toBannerResponse(banner);
}

export async function updateHomepageBanner(
  id: string,
  input: Partial<Omit<HomepageBanner, "_id" | "createdAt" | "updatedAt">>,
) {
  if (!ObjectId.isValid(id)) {
    throw new HomepageManagementError("Invalid banner reference.");
  }

  const collection = await getCollection<HomepageBanner>("store_banners");
  const result = await collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...input, updatedAt: new Date() } },
    { returnDocument: "after" },
  );

  if (!result) {
    throw new HomepageManagementError("Banner not found.", 404);
  }

  return toBannerResponse(result);
}

export async function deleteHomepageBanner(id: string) {
  if (!ObjectId.isValid(id)) {
    throw new HomepageManagementError("Invalid banner reference.");
  }

  const collection = await getCollection<HomepageBanner>("store_banners");
  const result = await collection.deleteOne({ _id: new ObjectId(id) });

  if (result.deletedCount === 0) {
    throw new HomepageManagementError("Banner not found.", 404);
  }
}

export async function getTopSellingProductIds() {
  const collection = await getCollection<HomepageSettings>("storefront_settings");
  const settings = await collection.findOne({ _id: "top-selling" });
  return settings?.productIds.map((id) => id.toString()) ?? [];
}

export async function saveTopSellingProducts(productIds: string[]) {
  if (
    productIds.length > 12 ||
    productIds.some((id) => !ObjectId.isValid(id)) ||
    new Set(productIds).size !== productIds.length
  ) {
    throw new HomepageManagementError("Please select up to 12 unique valid products.");
  }

  const ids = productIds.map((id) => new ObjectId(id));
  const products = await getCollection("products");

  if (ids.length) {
    const count = await products.countDocuments({
      _id: { $in: ids },
      status: "PUBLISHED",
      currency: "BDT",
    });

    if (count !== ids.length) {
      throw new HomepageManagementError("Only published products can be selected.");
    }
  }

  const collection = await getCollection<HomepageSettings>("storefront_settings");
  await collection.updateOne(
    { _id: "top-selling" },
    {
      $set: {
        productIds: ids,
        updatedAt: new Date(),
      },
    },
    { upsert: true },
  );

  return productIds;
}
