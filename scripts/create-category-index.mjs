
import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const client = new MongoClient(uri);

async function createCategorySlugIndex(collection) {
  const duplicates = await collection.aggregate([
    {
      $group: {
        _id: "$slug",
        count: { $sum: 1 },
        documentIds: { $push: "$_id" },
      },
    },
    {
      $match: {
        count: { $gt: 1 },
      },
    },
  ]).toArray();

  if (duplicates.length > 0) {
    console.error("Duplicate category slugs found:");
    console.error(JSON.stringify(duplicates, null, 2));

    throw new Error(
      "Resolve duplicate category slugs before creating the unique index."
    );
  }

  const indexName = await collection.createIndex(
    { slug: 1 },
    {
      unique: true,
      name: "uniq_categories_slug",
    }
  );

  console.log(`Category unique index ready: ${indexName}`);
}

async function setupCategoryIndexes() {
  try {
    await client.connect();

    const db = client.db(dbName);

    await createCategorySlugIndex(
      db.collection("categories")
    );

    console.log("Category indexes created successfully.");
  } finally {
    await client.close();
  }
}

setupCategoryIndexes().catch((error) => {
  console.error("Category index setup failed:", error);
  process.exitCode = 1;
});
