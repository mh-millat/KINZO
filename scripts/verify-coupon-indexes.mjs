
import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const client = new MongoClient(uri);

const expectedIndexes = [
  {
    collection: "coupons",
    name: "uniq_coupons_code",
    key: { code: 1 },
    unique: true,
    collation: { locale: "en", strength: 2 },
  },
  {
    collection: "coupon_usages",
    name: "uniq_coupon_usages_order",
    key: { orderId: 1 },
    unique: true,
  },
  {
    collection: "coupon_usages",
    name: "idx_coupon_usages_coupon_user",
    key: { couponId: 1, userId: 1 },
    unique: false,
  },
];

async function verifyIndexes(db) {
  let failed = false;

  for (const expected of expectedIndexes) {
    const indexes = await db
      .collection(expected.collection)
      .listIndexes()
      .toArray();

    const actual = indexes.find(
      (index) => index.name === expected.name
    );

    console.log(`\nChecking: ${expected.collection}.${expected.name}`);

    if (!actual) {
      console.error("FAIL: Index not found");
      failed = true;
      continue;
    }

    const keyMatches =
      JSON.stringify(actual.key) === JSON.stringify(expected.key);

    const uniqueMatches =
      Boolean(actual.unique) === expected.unique;

    const collationMatches = expected.collation
      ? actual.collation?.locale === expected.collation.locale &&
        actual.collation?.strength === expected.collation.strength
      : true;

    if (keyMatches && uniqueMatches && collationMatches) {
      console.log("PASS: Index configuration is correct");
      console.log(JSON.stringify(actual, null, 2));
    } else {
      console.error("FAIL: Index configuration mismatch");
      console.error("Expected:", JSON.stringify(expected, null, 2));
      console.error("Actual:", JSON.stringify(actual, null, 2));
      failed = true;
    }
  }

  if (failed) {
    throw new Error("One or more coupon indexes failed verification");
  }

  console.log("\nAll coupon indexes verified successfully.");
}

async function main() {
  try {
    await client.connect();

    const db = client.db(dbName);

    await verifyIndexes(db);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error("\nCoupon index verification failed:", error);
  process.exitCode = 1;
});
