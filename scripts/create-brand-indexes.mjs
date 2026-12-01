import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const client = new MongoClient(uri);

async function setupBrandIndexes() {
  try {
    await client.connect();
    const db = client.db(dbName);
    const brands = db.collection("brands");

    const duplicates = await brands.aggregate([
      { $group: { _id: "$slug", count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
    ]).toArray();

    if (duplicates.length > 0) {
      throw new Error("Resolve duplicate brand slugs before creating unique index.");
    }

    await brands.createIndex(
      { slug: 1 },
      { unique: true, name: "uniq_brands_slug" },
    );
    await brands.createIndex(
      { isActive: 1, name: 1 },
      { name: "idx_brands_active_name" },
    );

    console.log("Brand indexes created successfully.");
  } finally {
    await client.close();
  }
}

setupBrandIndexes().catch((error) => {
  console.error("Brand index setup failed:", error);
  process.exitCode = 1;
});
