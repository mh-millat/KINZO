import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config({ path: [".env.local", ".env"] });

const uri = process.env.DATABASE_URL;
const dbName = process.env.MONGODB_DB_NAME || "kinzo";

if (!uri) {
  throw new Error("DATABASE_URL is missing from environment variables");
}

const client = new MongoClient(uri);

async function setupStorefrontIndexes() {
  try {
    await client.connect();
    const db = client.db(dbName);
    const storeBanners = db.collection("store_banners");
    const wishlists = db.collection("wishlists");
    const wishlistItems = db.collection("wishlist_items");

    await storeBanners.createIndex(
      { isActive: 1, sortOrder: 1, createdAt: -1 },
      { name: "idx_store_banners_active_sort" },
    );

    await wishlists.createIndex(
      { userId: 1 },
      { unique: true, name: "uniq_wishlists_userId" },
    );

    await wishlistItems.createIndex(
      { wishlistId: 1, productId: 1 },
      { unique: true, name: "uniq_wishlist_items_wishlist_product" },
    );

    console.log("Storefront banner and wishlist indexes created successfully.");
  } finally {
    await client.close();
  }
}

setupStorefrontIndexes().catch((error) => {
  console.error("Storefront index setup failed:", error);
  process.exitCode = 1;
});
