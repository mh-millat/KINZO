import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing");
}

const client = new MongoClient(uri);

async function createUserEmailIndex(collection) {
  const invalidEmails = await collection.find({
    $or: [
      { email: { $exists: false } },
      { email: null },
      { email: "" },
      { email: { $not: { $type: "string" } } },
    ],
  }).project({ _id: 1, email: 1 }).toArray();

  if (invalidEmails.length > 0) {
    throw new Error("Invalid user emails found. Resolve them first.");
  }

  const duplicates = await collection.aggregate([
    {
      $group: {
        _id: { $toLower: "$email" },
        count: { $sum: 1 },
      },
    },
    {
      $match: { count: { $gt: 1 } },
    },
  ]).toArray();

  if (duplicates.length > 0) {
    console.error("Duplicate emails found:");
    console.error(JSON.stringify(duplicates, null, 2));
    throw new Error("Resolve duplicate emails before creating the index.");
  }

  const indexName = await collection.createIndex(
    { email: 1 },
    {
      unique: true,
      name: "uniq_users_email_ci",
      collation: {
        locale: "en",
        strength: 2,
      },
    }
  );

  console.log(`User email unique index ready: ${indexName}`);
}

async function setupUserIndexes() {
  try {
    await client.connect();

    const db = client.db(dbName);

    await createUserEmailIndex(db.collection("users"));

    console.log("User email index setup completed.");
  } finally {
    await client.close();
  }
}

setupUserIndexes().catch((error) => {
  console.error("User email index setup failed:", error);
  process.exitCode = 1;
});
