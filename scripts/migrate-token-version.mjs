import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) throw new Error("DATABASE_URL is missing");

const client = new MongoClient(uri);

async function migrateTokenVersion() {
  try {
    await client.connect();

    const db = client.db(dbName);
    const users = db.collection("users");
    const sessions = db.collection("sessions");
    const now = new Date();

    const session = client.startSession();

    let report;

    try {
      await session.withTransaction(async () => {
        const invalidUsers = await users.countDocuments(
          {
            tokenVersion: {
              $exists: true,
              $not: { $type: "int" },
            },
          },
          { session }
        );

        const invalidSessions = await sessions.countDocuments(
          {
            tokenVersion: {
              $exists: true,
              $not: { $type: "int" },
            },
          },
          { session }
        );

        if (invalidUsers > 0 || invalidSessions > 0) {
          throw new Error(
            `Invalid tokenVersion values found. Users: ${invalidUsers}, Sessions: ${invalidSessions}. Migration stopped.`
          );
        }

        const userResult = await users.updateMany(
          { tokenVersion: { $exists: false } },
          {
            $set: {
              tokenVersion: 0,
              updatedAt: now,
            },
          },
          { session }
        );

        const activeOldSessions = await sessions.countDocuments(
          {
            tokenVersion: { $exists: false },
            revokedAt: null,
            expiresAt: { $gt: now },
          },
          { session }
        );

        const sessionResult = await sessions.updateMany(
          { tokenVersion: { $exists: false } },
          [
            {
              $set: {
                tokenVersion: 0,
                updatedAt: now,
                revokedAt: {
                  $cond: [
                    {
                      $and: [
                        { $eq: [{ $ifNull: ["$revokedAt", null] }, null] },
                        { $gt: ["$expiresAt", now] },
                      ],
                    },
                    now,
                    "$revokedAt",
                  ],
                },
              },
            },
          ],
          { session }
        );

        report = {
          usersUpdated: userResult.modifiedCount,
          sessionsUpdated: sessionResult.modifiedCount,
          oldSessionsRevoked: activeOldSessions,
        };
      }, {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        readPreference: "primary",
      });
    } finally {
      await session.endSession();
    }

    console.log("Token version migration completed:");
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await client.close();
  }
}

migrateTokenVersion().catch((error) => {
  console.error("Token version migration failed:", error.message);
  process.exitCode = 1;
});