import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const client = new MongoClient(uri);

async function setupAdminAuditIndexes() {
  try {
    await client.connect();
    const db = client.db(dbName);
    const adminLogs = db.collection("admin_logs");

    await adminLogs.createIndex(
      { createdAt: -1, _id: -1 },
      { name: "idx_admin_logs_createdAt_desc" },
    );
    await adminLogs.createIndex(
      { action: 1, createdAt: -1 },
      { name: "idx_admin_logs_action_createdAt" },
    );
    await adminLogs.createIndex(
      { resourceType: 1, createdAt: -1 },
      { name: "idx_admin_logs_resourceType_createdAt" },
    );
    await adminLogs.createIndex(
      { adminId: 1, createdAt: -1 },
      { name: "idx_admin_logs_adminId_createdAt" },
    );

    console.log("Admin audit log indexes created successfully.");
  } finally {
    await client.close();
  }
}

setupAdminAuditIndexes().catch((error) => {
  console.error("Admin audit index setup failed:", error);
  process.exitCode = 1;
});
