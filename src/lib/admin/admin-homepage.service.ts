import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection } from "@/lib/database";
import {
  getCachedStorefrontData,
  invalidateStorefrontCache,
  STOREFRONT_CACHE_KEYS,
} from "@/lib/cache/storefront-cache.service";
import { writeAdminAuditLog } from "@/lib/admin/admin-audit-log.service";

const MAX_TOTAL_BANNERS = 20;

export type HomepageBanner = {
  _id: ObjectId;
  title: string;
  subtitle: string;
  imageUrl: string;
  imagePublicId: string;
  imageAlt: string;
  ctaLabel: string;
  ctaUrl: string;
  placement?: "HERO" | "MID_PAGE";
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

type HomepageAuditContext = {
  actorUserId: string;
  request?: Request;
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

export async function getAdminBannerById(id: string) {
  if (!ObjectId.isValid(id)) {
    throw new HomepageManagementError("Invalid banner reference.");
  }

  const collection = await getCollection<HomepageBanner>("store_banners");
  const banner = await collection.findOne({ _id: new ObjectId(id) });

  if (!banner) {
    throw new HomepageManagementError("Banner not found.", 404);
  }

  return toBannerResponse(banner);
}

async function loadActiveHomepageBanners() {
  const collection = await getCollection<HomepageBanner>("store_banners");
  const banners = await collection
    .find({ isActive: true })
    .sort({ sortOrder: 1, createdAt: -1 })
    .limit(10)
    .toArray();

  return banners.map(toBannerResponse);
}

export async function getActiveHomepageBanners() {
  return getCachedStorefrontData(
    STOREFRONT_CACHE_KEYS.BANNERS,
    20,
    loadActiveHomepageBanners,
  );
}

export async function createHomepageBanner(
  input: Omit<HomepageBanner, "_id" | "createdAt" | "updatedAt">,
  audit?: HomepageAuditContext,
) {
  const collection = await getCollection<HomepageBanner>("store_banners");
  const totalBanners = await collection.countDocuments({});

  if (totalBanners >= MAX_TOTAL_BANNERS) {
    throw new HomepageManagementError(
      `Maximum of ${MAX_TOTAL_BANNERS} banners allowed.`,
      409,
    );
  }

  const now = new Date();

  const banner: HomepageBanner = {
    ...input,
    _id: new ObjectId(),
    createdAt: now,
    updatedAt: now,
  };

  await collection.insertOne(banner);
  await invalidateStorefrontCache(STOREFRONT_CACHE_KEYS.BANNERS);

  if (audit) {
    await writeAdminAuditLog({
      actorUserId: audit.actorUserId,
      action: "HOMEPAGE_BANNER_CREATED",
      resourceType: "BANNER",
      resourceId: banner._id.toString(),
      description: `Created homepage banner "${banner.title}"`,
      request: audit.request,
      metadata: {
        title: banner.title,
        isActive: banner.isActive,
        sortOrder: banner.sortOrder,
      },
    });
  }

  return toBannerResponse(banner);
}

export async function updateHomepageBanner(
  id: string,
  input: Partial<Omit<HomepageBanner, "_id" | "createdAt" | "updatedAt">>,
  audit?: HomepageAuditContext,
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
  await invalidateStorefrontCache(STOREFRONT_CACHE_KEYS.BANNERS);

  if (audit) {
    await writeAdminAuditLog({
      actorUserId: audit.actorUserId,
      action: "HOMEPAGE_BANNER_UPDATED",
      resourceType: "BANNER",
      resourceId: id,
      description: `Updated homepage banner "${result.title}"`,
      request: audit.request,
      metadata: {
        updatedFields: Object.keys(input),
        isActive: result.isActive,
        sortOrder: result.sortOrder,
      },
    });
  }

  return toBannerResponse(result);
}

export async function deleteHomepageBanner(
  id: string,
  audit?: HomepageAuditContext,
) {
  if (!ObjectId.isValid(id)) {
    throw new HomepageManagementError("Invalid banner reference.");
  }

  const collection = await getCollection<HomepageBanner>("store_banners");
  const deleted = await collection.findOneAndDelete({ _id: new ObjectId(id) });

  if (!deleted) {
    throw new HomepageManagementError("Banner not found.", 404);
  }
  await invalidateStorefrontCache(STOREFRONT_CACHE_KEYS.BANNERS);

  if (audit) {
    await writeAdminAuditLog({
      actorUserId: audit.actorUserId,
      action: "HOMEPAGE_BANNER_DELETED",
      resourceType: "BANNER",
      resourceId: id,
      description: `Deleted homepage banner "${deleted.title}"`,
      request: audit.request,
      metadata: {
        title: deleted.title,
      },
    });
  }
}

export async function getTopSellingProductIds() {
  const collection = await getCollection<HomepageSettings>("storefront_settings");
  const settings = await collection.findOne({ _id: "top-selling" });
  return settings?.productIds.map((id) => id.toString()) ?? [];
}

export async function saveTopSellingProducts(
  productIds: string[],
  audit?: HomepageAuditContext,
) {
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
  await invalidateStorefrontCache("kinzo:cache:storefront:top-selling");

  if (audit) {
    await writeAdminAuditLog({
      actorUserId: audit.actorUserId,
      action: "HOMEPAGE_TOP_SELLING_UPDATED",
      resourceType: "HOMEPAGE_SETTINGS",
      resourceId: "top-selling",
      description: `Updated top-selling homepage products (${productIds.length} selected)`,
      request: audit.request,
      metadata: {
        productCount: productIds.length,
      },
    });
  }

  return productIds;
}
