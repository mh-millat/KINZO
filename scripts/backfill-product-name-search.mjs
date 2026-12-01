import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

function normalizeProductSearchName(value) {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

const client = new MongoClient(uri);

async function backfill() {
  try {
    await client.connect();

    const products = client.db(dbName).collection("products");
    const cursor = products.find(
      { name: { $type: "string" } },
      { projection: { _id: 1, name: 1, nameSearch: 1 } },
    ).batchSize(200);

    let operations = [];
    let scanned = 0;
    let updated = 0;

    for await (const product of cursor) {
      scanned++;
      const nameSearch = normalizeProductSearchName(product.name);

      if (product.nameSearch === nameSearch) continue;

      operations.push({
        updateOne: {
          filter: { _id: product._id },
          update: { $set: { nameSearch } },
        },
      });

      if (operations.length >= 200) {
        const result = await products.bulkWrite(operations, { ordered: false });
        updated += result.modifiedCount;
        operations = [];
      }
    }

    if (operations.length > 0) {
      const result = await products.bulkWrite(operations, { ordered: false });
      updated += result.modifiedCount;
    }

    console.log(`Scanned: ${scanned}`);
    console.log(`Updated: ${updated}`);
    console.log("Product nameSearch backfill completed.");
  } finally {
    await client.close();
  }
}

backfill().catch((error) => {
  console.error("Product nameSearch backfill failed:", error);
  process.exitCode = 1;
});
