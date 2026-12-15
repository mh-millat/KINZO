
import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const client = new MongoClient(uri);

async function collectionExists(db, name) {
  const result = await db
    .listCollections({ name }, { nameOnly: true })
    .toArray();

  return result.length > 0;
}

async function ensureCollection(db, name) {
  if (!(await collectionExists(db, name))) {
    await db.createCollection(name);
    console.log(`Collection created: ${name}`);
  }
}

async function verifyCouponData(db) {
  const coupons = db.collection("coupons");

  const invalidCodes = await coupons.find({
    $or: [
      { code: { $exists: false } },
      { code: { $not: { $type: "string" } } },
      { code: "" },
    ],
  }).project({ _id: 1, code: 1 }).toArray();

  if (invalidCodes.length > 0) {
    throw new Error(
      `Invalid coupon codes found. Resolve them first:\n${JSON.stringify(invalidCodes, null, 2)}`
    );
  }

  const duplicateCodes = await coupons.aggregate([
    {
      $group: {
        _id: { $toUpper: { $trim: { input: "$code" } } },
        count: { $sum: 1 },
        documentIds: { $push: "$_id" },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]).toArray();

  if (duplicateCodes.length > 0) {
    throw new Error(
      `Duplicate coupon codes found. Resolve them first:\n${JSON.stringify(duplicateCodes, null, 2)}`
    );
  }

  const usages = db.collection("coupon_usages");

  const invalidUsages = await usages.find({
    $or: [
      { orderId: { $exists: false } },
      { orderId: { $not: { $type: "objectId" } } },
      { couponId: { $not: { $type: "objectId" } } },
      { userId: { $not: { $type: "objectId" } } },
    ],
  }).project({
    _id: 1,
    orderId: 1,
    couponId: 1,
    userId: 1,
  }).toArray();

  if (invalidUsages.length > 0) {
    throw new Error(
      `Invalid coupon usage records found. Resolve them first:\n${JSON.stringify(invalidUsages, null, 2)}`
    );
  }

  const duplicateOrderIds = await usages.aggregate([
    {
      $group: {
        _id: "$orderId",
        count: { $sum: 1 },
        documentIds: { $push: "$_id" },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]).toArray();

  if (duplicateOrderIds.length > 0) {
    throw new Error(
      `Duplicate coupon usage order IDs found. Resolve them first:\n${JSON.stringify(duplicateOrderIds, null, 2)}`
    );
  }
}

async function createCouponIndexes(db) {
  const coupons = db.collection("coupons");
  const usages = db.collection("coupon_usages");

  const couponCodeIndex = await coupons.createIndex(
    { code: 1 },
    {
      unique: true,
      name: "uniq_coupons_code",
      collation: {
        locale: "en",
        strength: 2,
      },
    }
  );

  console.log(`Coupon code index ready: ${couponCodeIndex}`);

  const existingOrderIndex = (await usages.listIndexes().toArray()).find((index) => index.name === "uniq_coupon_usages_order");
  if (existingOrderIndex) await usages.dropIndex("uniq_coupon_usages_order");
  const usageOrderIndex = await usages.createIndex(
    { orderId: 1 },
    { name: "idx_coupon_usages_order" }
  );

  console.log(`Coupon usage order index ready: ${usageOrderIndex}`);

  const usageUserIndex = await usages.createIndex(
    { couponId: 1, userId: 1 },
    {
      name: "idx_coupon_usages_coupon_user",
    }
  );

  console.log(`Coupon user lookup index ready: ${usageUserIndex}`);
}

async function main() {
  try {
    await client.connect();

    const db = client.db(dbName);

    await ensureCollection(db, "coupons");
    await ensureCollection(db, "coupon_usages");

    await verifyCouponData(db);
    await createCouponIndexes(db);

    console.log("\nCoupon indexes created successfully.");
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error("\nCoupon index setup failed:", error);
  process.exitCode = 1;
});
