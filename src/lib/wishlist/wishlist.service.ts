
import "server-only";

import { ObjectId, type Document } from "mongodb";

import { getCollection } from "@/lib/database";
import type { AddWishlistItemInput } from "./wishlist-validation.schema";

type WishlistDocument = Document & {
  _id: ObjectId;
  userId: ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

type WishlistItemDocument = Document & {
  _id: ObjectId;
  wishlistId: ObjectId;
  productId: ObjectId;
  createdAt: Date;
};

type ProductDocument = Document & {
  _id: ObjectId;
  name: string;
  slug: string;
  basePriceMinor: number;
  comparePriceMinor?: number | null;
  currency: string;
  status: string;
};

export class WishlistError extends Error {
  constructor(
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = "WishlistError";
  }
}

async function getOrCreateWishlist(
  userId: string
): Promise<WishlistDocument> {
  if (!ObjectId.isValid(userId)) {
    throw new WishlistError("Invalid user ID");
  }

  const userObjectId = new ObjectId(userId);
  const wishlists =
    await getCollection<WishlistDocument>("wishlists");

  const now = new Date();

  await wishlists.updateOne(
    { userId: userObjectId },
    {
      $setOnInsert: {
        _id: new ObjectId(),
        userId: userObjectId,
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  const wishlist = await wishlists.findOne({
    userId: userObjectId,
  });

  if (!wishlist) {
    throw new WishlistError("Unable to create wishlist", 500);
  }

  return wishlist;
}

export async function getWishlist(userId: string) {
  const wishlist = await getOrCreateWishlist(userId);

  const [itemsCollection, productsCollection] = await Promise.all([
    getCollection<WishlistItemDocument>("wishlist_items"),
    getCollection<ProductDocument>("products"),
  ]);

  const items = await itemsCollection
    .find({ wishlistId: wishlist._id })
    .project({ _id: 1, wishlistId: 1, productId: 1, createdAt: 1 })
    .sort({ createdAt: -1 })
    .toArray();

  const productIds = items.map((item) => item.productId);

  const products = productIds.length
    ? await productsCollection
        .find(
          { _id: { $in: productIds } },
          { projection: { _id: 1, name: 1, slug: 1, basePriceMinor: 1, comparePriceMinor: 1, currency: 1, status: 1 } },
        )
        .toArray()
    : [];

  const productMap = new Map(
    products.map((product) => [
      product._id.toString(),
      product,
    ])
  );

  return {
    wishlistId: wishlist._id.toString(),
    totalItems: items.length,
    items: items.map((item) => ({
      wishlistItemId: item._id.toString(),
      productId: item.productId.toString(),
      createdAt: item.createdAt,
      product: productMap.get(item.productId.toString()) ?? null,
    })),
  };
}

export async function getWishlistProductIds(userId: string): Promise<string[]> {
  const wishlist = await getOrCreateWishlist(userId);
  const items = await getCollection<WishlistItemDocument>("wishlist_items");
  const rows = await items
    .find({ wishlistId: wishlist._id }, { projection: { productId: 1 } })
    .toArray();
  return rows.map((item) => item.productId.toString());
}

export async function addWishlistItem(
  userId: string,
  input: AddWishlistItemInput
) {
  const wishlist = await getOrCreateWishlist(userId);

  const productId = new ObjectId(input.productId);

  const products =
    await getCollection<ProductDocument>("products");

  const product = await products.findOne({
    _id: productId,
    status: "PUBLISHED",
  });

  if (!product) {
    throw new WishlistError("Product is unavailable", 404);
  }

  const items =
    await getCollection<WishlistItemDocument>("wishlist_items");

  const existingItem = await items.findOne({
    wishlistId: wishlist._id,
    productId,
  });

  if (!existingItem) {
    const now = new Date();

    try {
      await items.insertOne({
        _id: new ObjectId(),
        wishlistId: wishlist._id,
        productId,
        createdAt: now,
      });
    } catch (error) {
      if (
        typeof error !== "object" ||
        error === null ||
        !("code" in error) ||
        error.code !== 11000
      ) {
        throw error;
      }
    }
  }

  return getWishlist(userId);
}

export async function removeWishlistItem(
  userId: string,
  productId: string
) {
  if (!ObjectId.isValid(productId)) {
    throw new WishlistError("Invalid product ID");
  }

  const wishlist = await getOrCreateWishlist(userId);

  const items =
    await getCollection<WishlistItemDocument>("wishlist_items");

  await items.deleteOne({
    wishlistId: wishlist._id,
    productId: new ObjectId(productId),
  });

  return getWishlist(userId);
}

export async function clearWishlist(userId: string) {
  const wishlist = await getOrCreateWishlist(userId);

  const items =
    await getCollection<WishlistItemDocument>("wishlist_items");

  await items.deleteMany({
    wishlistId: wishlist._id,
  });

  return getWishlist(userId);
}
