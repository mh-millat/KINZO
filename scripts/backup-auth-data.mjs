import dotenv from "dotenv";
import { MongoClient, BSON } from "mongodb";
import fs from "node:fs/promises";
import path from "node:path";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";
const backupDir = "C:/backend/kinzo-db-backup";

if (!uri) throw new Error("DATABASE_URL is missing");

const client = new MongoClient(uri);

async function backup() {
  try {
    await fs.mkdir(backupDir, { recursive: true });
    await client.connect();

    const db = client.db(dbName);

    for (const name of ["users", "sessions"]) {
      const documents = await db.collection(name).find({}).toArray();

      const buffers = documents.map((document) =>
        BSON.serialize(document)
      );

      const output = Buffer.concat(buffers);

      const filePath = path.join(backupDir, `${name}.bson`);

      await fs.writeFile(filePath, output, { flag: "wx" });

      console.log(`${name}: ${documents.length} documents backed up`);
    }

    console.log("BSON backup completed.");
  } finally {
    await client.close();
  }
}

backup().catch((error) => {
  console.error("Backup failed:", error.message);
  process.exitCode = 1;
});