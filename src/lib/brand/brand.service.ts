
import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection } from "@/lib/database";

import type {
  CreateBrandInput,
  UpdateBrandInput,
} from "./brand-validation.schema";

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

export async function createBrand(input: CreateBrandInput) {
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
  const brands = await getCollection<BrandDocument>("brands");

  const result = await brands
    .find({ isActive: true })
    .sort({ name: 1 })
    .toArray();

  return result.map(formatBrand);
}


export async function updateBrand(
  brandId: string,
  input: UpdateBrandInput
) {
  if (!ObjectId.isValid(brandId)) {
    throw new BrandError("Invalid brand ID");
  }

  const brands = await getCollection<BrandDocument>("brands");

  const id = new ObjectId(brandId);

  const existing = await brands.findOne({ _id: id });

  if (!existing) {
    throw new BrandError("Brand not found", 404);
  }

  const updateData: Record<string, unknown> = {
    updatedAt: new Date(),
  };

  if (input.name !== undefined) updateData.name = input.name;
  if (input.slug !== undefined) updateData.slug = input.slug;

  if (input.logoUrl !== undefined) {
    updateData.logoUrl = input.logoUrl;
  }

  if (input.description !== undefined) {
    updateData.description = input.description;
  }

  if (input.isActive !== undefined) {
    updateData.isActive = input.isActive;
  }

  try {
    await brands.updateOne(
      { _id: id },
      { $set: updateData }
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

  const updated = await brands.findOne({ _id: id });

  if (!updated) {
    throw new BrandError(
      "Unable to retrieve updated brand",
      500
    );
  }

  return formatBrand(updated);
}

export async function deleteBrand(brandId: string) {
  if (!ObjectId.isValid(brandId)) {
    throw new BrandError("Invalid brand ID");
  }

  const brands = await getCollection<BrandDocument>("brands");

  const id = new ObjectId(brandId);

  const existing = await brands.findOne({ _id: id });

  if (!existing) {
    throw new BrandError("Brand not found", 404);
  }

  const products = await getCollection("products");

  const productExists = await products.findOne({
    brandId: id,
  });

  if (productExists) {
    throw new BrandError(
      "This brand contains products. Deactivate it instead.",
      409
    );
  }

  await brands.deleteOne({ _id: id });

  return { id: brandId };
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
