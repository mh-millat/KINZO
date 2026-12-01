import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const client = new MongoClient(uri);

async function ensureUniqueIndex(db, collectionName, groupId, key, indexName) {
  const collection = db.collection(collectionName);

  const duplicates = await collection.aggregate([
    {
      $group: {
        _id: groupId,
        count: { $sum: 1 },
        documentIds: { $push: "$_id" },
      },
    },
    { $match: { count: { $gt: 1 } } },
    { $limit: 20 },
  ]).toArray();

  if (duplicates.length > 0) {
    throw new Error(
      `Duplicates found in ${collectionName}. Resolve before creating ${indexName}:\n${JSON.stringify(duplicates, null, 2)}`
    );
  }

  const indexes = await collection.listIndexes().toArray();
  const existing = indexes.find((index) =>
    index.unique === true &&
    JSON.stringify(index.key) === JSON.stringify(key)
  );

  if (existing) {
    console.log(`Unique index already exists: ${collectionName}.${existing.name}`);
    return;
  }

  const result = await collection.createIndex(key, {
    unique: true,
    name: indexName,
  });

  console.log(`Unique index created: ${collectionName}.${result}`);
}

async function setupIndexes() {
  try {
    await client.connect();
    const db = client.db(dbName);

    await ensureUniqueIndex(
      db,
      "carts",
      "$userId",
      { userId: 1 },
      "uq_carts_user_id"
    );

    await ensureUniqueIndex(
      db,
      "cart_items",
      {
        cartId: "$cartId",
        productId: "$productId",
        variantId: { $ifNull: ["$variantId", null] },
      },
      { cartId: 1, productId: 1, variantId: 1 },
      "uq_cart_items_cart_product_variant"
    );

    console.log("Cart indexes setup completed.");
  } finally {
    await client.close();
  }
}

setupIndexes().catch((error) => {
  console.error("Cart index setup failed:", error);
  process.exitCode = 1;
});
