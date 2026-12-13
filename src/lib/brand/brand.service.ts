import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection, runMongoTransaction } from "@/lib/database";
import { writeAdminAuditLog } from "@/lib/admin/admin-audit-log.service";
import {
  getCachedStorefrontData,
  invalidateStorefrontCache,
  STOREFRONT_CACHE_KEYS,
} from "@/lib/cache/storefront-cache.service";

import type {
  CreateBrandInput,
  UpdateBrandInput,
} from "./brand-validation.schema";

type BrandAuditContext = {
  actorUserId: string;
  request?: Request;
};

type BrandDocument = Document & {
  _id: ObjectId;
  name: string;
  slug: string;
  logoUrl?: string | null;
  description?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export class BrandError extends Error {
  constructor(
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = "BrandError";
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

function formatBrand(brand: BrandDocument) {
  return {
    ...brand,
    _id: brand._id.toString(),
  };
}

export async function createBrand(
  input: CreateBrandInput,
  audit?: BrandAuditContext
) {
  const brands = await getCollection<BrandDocument>("brands");

  const now = new Date();

  const brand: BrandDocument = {
    _id: new ObjectId(),
    name: input.name,
    slug: input.slug,
    logoUrl: input.logoUrl ?? null,
    description: input.description ?? null,
    isActive: input.isActive,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await brands.insertOne(brand);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new BrandError(
        "A brand with this slug already exists",
        409
      );
    }

    throw error;
  }

  if (audit) {
    await writeAdminAuditLog({
      actorUserId: audit.actorUserId,
      action: "BRAND_CREATED",
      resourceType: "BRAND",
      resourceId: brand._id.toString(),
      description: `Created brand "${brand.name}" (${brand.slug})`,
      request: audit.request,
      metadata: {
        name: brand.name,
        slug: brand.slug,
        isActive: brand.isActive,
      },
    });
  }

  await invalidateStorefrontCache(STOREFRONT_CACHE_KEYS.BRANDS);

  return formatBrand(brand);
}

export async function getBrands() {
  const brands = await getCollection<BrandDocument>("brands");

  const result = await brands
    .find({})
    .sort({ name: 1 })
    .toArray();

  return result.map(formatBrand);
}

export async function getActiveBrands() {
  return getCachedStorefrontData(
    STOREFRONT_CACHE_KEYS.BRANDS,
    60,
    async () => {
      const brands = await getCollection<BrandDocument>("brands");
      const result = await brands
        .find({ isActive: true })
        .sort({ name: 1 })
        .toArray();
      return result.map(formatBrand);
    },
  );
}

export async function updateBrand(
  brandId: string,
  input: UpdateBrandInput,
  audit?: BrandAuditContext
) {
  if (!ObjectId.isValid(brandId)) {
    throw new BrandError("Invalid brand ID");
  }

  const brands = await getCollection<BrandDocument>("brands");
  const id = new ObjectId(brandId);

  const updateData: Record<string, unknown> = {
    updatedAt: new Date(),
  };

  if (input.name !== undefined) updateData.name = input.name;
  if (input.slug !== undefined) updateData.slug = input.slug;
  if (input.logoUrl !== undefined) updateData.logoUrl = input.logoUrl;
  if (input.description !== undefined) updateData.description = input.description;
  if (input.isActive !== undefined) updateData.isActive = input.isActive;

  let updated: BrandDocument | null = null;

  try {
    updated = await brands.findOneAndUpdate(
      { _id: id },
      { $set: updateData },
      { returnDocument: "after" }
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new BrandError(
        "A brand with this slug already exists",
        409
      );
    }

    throw error;
  }

  if (!updated) {
    throw new BrandError("Brand not found", 404);
  }

  if (audit) {
    await writeAdminAuditLog({
      actorUserId: audit.actorUserId,
      action: "BRAND_UPDATED",
      resourceType: "BRAND",
      resourceId: brandId,
      description: `Updated brand "${updated.name}" (${updated.slug})`,
      request: audit.request,
      metadata: {
        updatedFields: Object.keys(input),
        slug: updated.slug,
        isActive: updated.isActive,
      },
    });
  }

  await invalidateStorefrontCache(STOREFRONT_CACHE_KEYS.BRANDS);

  return formatBrand(updated);
}

export async function deleteBrand(
  brandId: string,
  audit?: BrandAuditContext
) {
  if (!ObjectId.isValid(brandId)) {
    throw new BrandError("Invalid brand ID");
  }

  const id = new ObjectId(brandId);

  const deleted = await runMongoTransaction(async (session) => {
    const brands = await getCollection<BrandDocument>("brands");
    const products = await getCollection("products");

    const existing = await brands.findOne({ _id: id }, { session });

    if (!existing) {
      throw new BrandError("Brand not found", 404);
    }

    const productExists = await products.findOne(
      { brandId: id },
      { session, projection: { _id: 1 } }
    );

    if (productExists) {
      throw new BrandError(
        "This brand contains products. Deactivate it instead.",
        409
      );
    }

    await brands.deleteOne({ _id: id }, { session });

    if (audit) {
      await writeAdminAuditLog({
        actorUserId: audit.actorUserId,
        action: "BRAND_DELETED",
        resourceType: "BRAND",
        resourceId: brandId,
        description: `Deleted brand "${existing.name}" (${existing.slug})`,
        request: audit.request,
        metadata: {
          name: existing.name,
          slug: existing.slug,
        },
        session,
      });
    }

    return { id: brandId };
  });

  await invalidateStorefrontCache(STOREFRONT_CACHE_KEYS.BRANDS);

  return deleted;
}

export async function getActiveBrandBySlug(slug: string) {
  const brands = await getCollection<BrandDocument>("brands");

  const brand = await brands.findOne(
    { slug, isActive: true },
    {
      projection: {
        _id: 1,
        name: 1,
        slug: 1,
        logoUrl: 1,
        description: 1,
      },
    },
  );

  return brand ? formatBrand(brand) : null;
}
