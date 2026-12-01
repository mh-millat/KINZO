import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const client = new MongoClient(uri);

async function setupSessionIndexes() {
  try {
    await client.connect();
    const db = client.db(dbName);
    const sessions = db.collection("sessions");

    await sessions.createIndex(
      { refreshTokenHash: 1 },
      { unique: true, name: "uniq_sessions_refreshTokenHash" },
    );
    await sessions.createIndex(
      { userId: 1, revokedAt: 1 },
      { name: "idx_sessions_userId_revokedAt" },
    );
    await sessions.createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0, name: "ttl_sessions_expiresAt" },
    );

    console.log("Session indexes (including TTL) created successfully.");
  } finally {
    await client.close();
  }
}

setupSessionIndexes().catch((error) => {
  console.error("Session index setup failed:", error);
  process.exitCode = 1;
});
