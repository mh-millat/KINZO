import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing");
}

const client = new MongoClient(uri);

async function auditTokenVersion() {
  try {
    await client.connect();

    const db = client.db(dbName);
    const users = db.collection("users");
    const sessions = db.collection("sessions");
    const now = new Date();

    const report = {
      users: {
        total: await users.countDocuments({}),
        missingTokenVersion: await users.countDocuments({
          tokenVersion: { $exists: false },
        }),
        invalidTokenVersion: await users.countDocuments({
          tokenVersion: { $exists: true, $not: { $type: "int" } },
        }),
      },
      sessions: {
        total: await sessions.countDocuments({}),
        missingTokenVersion: await sessions.countDocuments({
          tokenVersion: { $exists: false },
        }),
        invalidTokenVersion: await sessions.countDocuments({
          tokenVersion: { $exists: true, $not: { $type: "int" } },
        }),
        active: await sessions.countDocuments({
          revokedAt: null,
          expiresAt: { $gt: now },
        }),
      },
    };

    console.log("Token version read-only audit:");
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await client.close();
  }
}

auditTokenVersion().catch((error) => {
  console.error("Token version audit failed:", error);
  process.exitCode = 1;
});
