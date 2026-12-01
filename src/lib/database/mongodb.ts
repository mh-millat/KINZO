import "server-only";

import {
  MongoClient,
  type ClientSession,
} from "mongodb";

import { env } from "@/lib/config/env";

const globalForMongo = globalThis as typeof globalThis & {
  kinzoMongoClient?: MongoClient;
};

const options = {
  maxPoolSize: 20,
  minPoolSize: 0,
  maxConnecting: 2,
  serverSelectionTimeoutMS: 10000,
  connectTimeoutMS: 10000,
  retryReads: true,
  retryWrites: true,
};

export const mongoClient =
  globalForMongo.kinzoMongoClient ??
  new MongoClient(env.DATABASE_URL, options);

if (env.NODE_ENV !== "production") {
  globalForMongo.kinzoMongoClient = mongoClient;
}

export async function connectMongo() {
  await mongoClient.connect();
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
