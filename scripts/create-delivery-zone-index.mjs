
import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const client = new MongoClient(uri);

async function createUniqueIndex(collection, indexName) {
  const duplicates = await collection.aggregate([
    {
      $group: {
        _id: {
          district: "$district",
          area: { $ifNull: ["$area", null] },
        },
        count: { $sum: 1 },
      },
    },
    {
      $match: {
        count: { $gt: 1 },
      },
    },
  ]).toArray();

  if (duplicates.length > 0) {
    console.error(`Duplicates found in ${collection.collectionName}:`);
    console.error(JSON.stringify(duplicates, null, 2));

    throw new Error(
      `Resolve duplicate records in ${collection.collectionName} first`
    );
  }

  const createdIndex = await collection.createIndex(
    { district: 1, area: 1 },
    {
      unique: true,
      name: indexName,
    }
  );

  console.log(
    `Index created successfully: ${createdIndex}`
  );
}

async function setupDeliveryIndexes() {
  try {
    await client.connect();

    const db = client.db(dbName);

    await createUniqueIndex(
      db.collection("delivery_zones"),
      "uniq_delivery_zones_district_area"
    );

    await createUniqueIndex(
      db.collection("delivery_areas"),
      "uniq_delivery_areas_district_area"
    );

    console.log("All delivery indexes created successfully.");
  } finally {
    await client.close();
  }
}

setupDeliveryIndexes().catch((error) => {
  console.error("Delivery index setup failed:", error);
  process.exitCode = 1;
});
