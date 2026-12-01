import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing");
}

const client = new MongoClient(uri);

async function createSingleOwnerIndex() {
  try {
    await client.connect();

    const users = client.db(dbName).collection("users");

    const ownerCount = await users.countDocuments({ role: "OWNER" });

    if (ownerCount > 1) {
      throw new Error(
        `Cannot create single-owner index: found ${ownerCount} OWNER accounts.`
      );
    }

    const indexName = await users.createIndex(
      { role: 1 },
      {
        unique: true,
        name: "uniq_single_owner",
        partialFilterExpression: {
          role: "OWNER",
        },
      }
    );

    console.log(`Single-owner index ready: ${indexName}`);
  } finally {
    await client.close();
  }
}

createSingleOwnerIndex().catch((error) => {
  console.error("Single-owner index setup failed:", error);
  process.exitCode = 1;
});
