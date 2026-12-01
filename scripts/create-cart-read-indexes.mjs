import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const client = new MongoClient(uri);

async function ensureIndex(collection, key, name) {
  const indexes = await collection.listIndexes().toArray();
  const expected = Object.entries(key);

  const existing = indexes.find((index) => {
    const actual = Object.entries(index.key);
    return (
      actual.length === expected.length &&
      actual.every(
        ([field, value], position) =>
          field === expected[position][0] &&
          value === expected[position][1],
      )
    );
  });

  if (existing) {
    console.log(`Already exists: ${collection.collectionName}.${existing.name}`);
    return;
  }

  await collection.createIndex(key, { name });
  console.log(`Created: ${collection.collectionName}.${name}`);
}

async function setupIndexes() {
  try {
    await client.connect();

    const database = client.db(dbName);

    await ensureIndex(
      database.collection("product_variants"),
      { productId: 1, isActive: 1 },
      "idx_product_variants_product_active",
    );

    await ensureIndex(
      database.collection("product_images"),
      { productId: 1, sortOrder: 1 },
      "idx_product_images_product_sort",
    );

    console.log("Cart read indexes setup completed.");
  } finally {
    await client.close();
  }
}

setupIndexes().catch((error) => {
  console.error("Cart read index setup failed:", error);
  process.exitCode = 1;
});
