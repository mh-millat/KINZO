import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const client = new MongoClient(uri);

async function setupOrderIndexes() {
  try {
    await client.connect();
    const db = client.db(dbName);
    const orders = db.collection("orders");
    const orderItems = db.collection("order_items");

    await orders.createIndex(
      { orderNumber: 1 },
      { unique: true, name: "uniq_orders_orderNumber" },
    );
    await orders.createIndex(
      { userId: 1, placedAt: -1 },
      { name: "idx_orders_user_placedAt" },
    );
    await orders.createIndex(
      { placedAt: -1, status: 1, paymentStatus: 1 },
      { name: "idx_orders_placedAt_status_payment" },
    );
    await orders.createIndex(
      { status: 1, placedAt: -1 },
      { name: "idx_orders_status_placedAt" },
    );

    await orderItems.createIndex(
      { orderId: 1 },
      { name: "idx_order_items_orderId" },
    );
    await orderItems.createIndex(
      { productId: 1 },
      { name: "idx_order_items_productId" },
    );

    console.log("Order and order_items indexes created successfully.");
  } finally {
    await client.close();
  }
}

setupOrderIndexes().catch((error) => {
  console.error("Order index setup failed:", error);
  process.exitCode = 1;
});
