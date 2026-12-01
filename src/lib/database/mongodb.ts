import "server-only";

import {
  MongoClient,
  type ClientSession,
  type MongoClientOptions,
} from "mongodb";

import { env } from "@/lib/config/env";

const globalForMongo = globalThis as typeof globalThis & {
  kinzoMongoClient?: MongoClient;
  kinzoMongoConnectPromise?: Promise<MongoClient>;
};

const options: MongoClientOptions = {
  maxPoolSize: env.NODE_ENV === "production" ? 50 : 20,
  minPoolSize: env.NODE_ENV === "production" ? 5 : 0,
  maxConnecting: 5,
  maxIdleTimeMS: 60000,
  serverSelectionTimeoutMS: 10000,
  connectTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  retryReads: true,
  retryWrites: true,
};

export const mongoClient =
  globalForMongo.kinzoMongoClient ??
  new MongoClient(env.DATABASE_URL, options);

globalForMongo.kinzoMongoClient = mongoClient;

export async function connectMongo() {
  if (!globalForMongo.kinzoMongoConnectPromise) {
    globalForMongo.kinzoMongoConnectPromise = mongoClient
      .connect()
      .catch((error) => {
        globalForMongo.kinzoMongoConnectPromise = undefined;
        throw error;
      });
  }

  await globalForMongo.kinzoMongoConnectPromise;
  return mongoClient.db(env.MONGODB_DB_NAME);
}

export async function getCollection<
  T extends import("mongodb").Document
>(name: string) {
  const database = await connectMongo();
  return database.collection<T>(name);
}

export async function runMongoTransaction<T>(
  operation: (session: ClientSession) => Promise<T>
): Promise<T> {
  await connectMongo();

  const session = mongoClient.startSession();

  try {
    const result = await session.withTransaction(
      async () => operation(session),
      {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        readPreference: "primary",
      }
    );

    return result as T;
  } finally {
    await session.endSession();
  }
}
