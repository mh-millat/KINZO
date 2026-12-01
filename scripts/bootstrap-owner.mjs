import dotenv from "dotenv";
import { MongoClient, ObjectId } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";
const email = process.env.KINZO_OWNER_EMAIL?.trim().toLowerCase();

if (!uri) throw new Error("DATABASE_URL is missing");
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error("Set KINZO_OWNER_EMAIL to the existing ADMIN email");
}

const client = new MongoClient(uri);

async function bootstrapOwner() {
  try {
    await client.connect();
    const database = client.db(dbName);
    const users = database.collection("users");
    const sessions = database.collection("sessions");
    const adminLogs = database.collection("admin_logs");

    const ownerCount = await users.countDocuments({ role: "OWNER" });
    if (ownerCount !== 0) {
      throw new Error(`Bootstrap blocked: found ${ownerCount} existing OWNER account(s).`);
    }

    await users.createIndex(
      { role: 1 },
      {
        unique: true,
        name: "uniq_single_owner",
        partialFilterExpression: { role: "OWNER" },
      }
    );

    await client.withSession(async (session) => {
      await session.withTransaction(async () => {
        const existingOwner = await users.findOne(
          { role: "OWNER" },
          { session }
        );
        if (existingOwner) throw new Error("An OWNER already exists.");

        const target = await users.findOne(
          { email, role: { $in: ["ADMIN", "MEMBER"] }, status: "ACTIVE" },
          { session }
        );
        if (!target) {
          throw new Error("No ACTIVE ADMIN found for KINZO_OWNER_EMAIL.");
        }

        if (
          !Number.isSafeInteger(target.tokenVersion) ||
          target.tokenVersion < 0 ||
          target.tokenVersion >= 2147483647
        ) {
          throw new Error("Target account has an invalid tokenVersion.");
        }

        const now = new Date();
        const update = await users.updateOne(
          {
            _id: target._id,
            role: target.role,
            status: "ACTIVE",
            tokenVersion: target.tokenVersion,
          },
          {
            $set: {
              role: "OWNER",
              tokenVersion: target.tokenVersion + 1,
              updatedAt: now,
            },
          },
          { session }
        );

        if (update.modifiedCount !== 1) {
          throw new Error("ADMIN account changed concurrently; no OWNER created.");
        }

        const revoked = await sessions.updateMany(
          { userId: target._id, revokedAt: null },
          { $set: { revokedAt: now } },
          { session }
        );

        await adminLogs.insertOne(
          {
            _id: new ObjectId(),
            adminId: target._id,
            action: "OWNER_BOOTSTRAPPED",
            resourceType: "USER",
            resourceId: target._id.toString(),
            description: "Initial OWNER role bootstrapped for existing ADMIN account",
            ipAddress: null,
            userAgent: "one-time-owner-bootstrap-script",
            metadata: {
              previousRole: target.role,
              newRole: "OWNER",
              revokedSessionCount: revoked.modifiedCount,
            },
            createdAt: now,
          },
          { session }
        );

        console.log(`OWNER bootstrap successful for ${email}.`);
        console.log(`Revoked sessions: ${revoked.modifiedCount}`);
      });
    });
  } finally {
    await client.close();
  }
}

bootstrapOwner().catch((error) => {
  console.error("OWNER bootstrap failed:", error.message);
  process.exitCode = 1;
});