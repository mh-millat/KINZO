
import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const client = new MongoClient(uri);

async function createUniqueIndex(collection, groupId, indexKey, indexName) {
  const duplicates = await collection.aggregate([
    {
      $group: {
        _id: groupId,
        count: { $sum: 1 },
        documentIds: { $push: "$_id" },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]).toArray();

  if (duplicates.length > 0) {
    console.error(`Duplicates found in ${collection.collectionName}:`);
    console.error(JSON.stringify(duplicates, null, 2));
    throw new Error(`Resolve duplicates before creating ${indexName}`);
  }

  const result = await collection.createIndex(indexKey, {
    unique: true,
    name: indexName,
  });

  console.log(`Unique index ready: ${result}`);
}

async function setupIndexes() {
  try {
    await client.connect();

    const database = client.db(dbName);

    await createUniqueIndex(
      database.collection("products"),
      "$slug",
      { slug: 1 },
      "uniq_products_slug",
    );

    await createUniqueIndex(
      database.collection("product_variants"),
      "$sku",
      { sku: 1 },
      "uniq_product_variants_sku",
    );

    await createUniqueIndex(
      database.collection("inventory"),
      {
        productId: "$productId",
        variantId: { $ifNull: ["$variantId", null] },
      },
      { productId: 1, variantId: 1 },
      "uniq_inventory_product_variant",
    );

    await database.collection("products").createIndex(
      { status: 1, currency: 1, publishedAt: -1, _id: -1 },
      { name: "idx_products_storefront_listing" },
    );

    await database.collection("products").createIndex(
      { status: 1, currency: 1, nameSearch: 1, _id: 1 },
      { name: "idx_products_storefront_name_search" },
    );

    console.log("Product and inventory indexes created successfully.");
  } finally {
    await client.close();
  }
}

setupIndexes().catch((error) => {
  console.error("Index setup failed:", error);
  process.exitCode = 1;
});

