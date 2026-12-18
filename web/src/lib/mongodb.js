import { MongoClient } from "mongodb";

const globalForMongo = globalThis;

const CLIENT_OPTIONS = {
  maxPoolSize: 10,
  minPoolSize: 0,
  maxIdleTimeMS: 60000,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 20000,
};

/**
 * Returns a cached MongoClient promise suitable for Vercel serverless functions
 * and Next.js development HMR without leaking connections across invocations.
 */
export async function getMongoClient() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI environment variable is missing.");
  }

  if (!globalForMongo._mongoClientPromise) {
    const client = new MongoClient(uri, CLIENT_OPTIONS);
    globalForMongo._mongoClientPromise = client.connect().catch((err) => {
      globalForMongo._mongoClientPromise = null;
      throw err;
    });
  }

  return globalForMongo._mongoClientPromise;
}

export async function getDatabase() {
  const client = await getMongoClient();
  const dbName = process.env.MONGODB_DB || "whatsapp_bot";
  return client.db(dbName);
}

/**
 * Returns the `stickers` collection and ensures query indexes exist once per cold start.
 */
export async function getStickersCollection() {
  const db = await getDatabase();
  const collection = db.collection("stickers");

  if (!globalForMongo._stickerIndexesReadyPromise) {
    globalForMongo._stickerIndexesReadyPromise = Promise.all([
      collection.createIndex({ id: 1 }, { unique: true }),
      collection.createIndex({ createdAt: -1, _id: -1 }),
      collection.createIndex({ hasSound: 1, createdAt: -1 }),
      collection.createIndex({ isAnimated: 1, createdAt: -1 }),
      collection.createIndex({ tags: 1 }),
    ]).catch((err) => {
      globalForMongo._stickerIndexesReadyPromise = null;
      throw err;
    });
  }

  await globalForMongo._stickerIndexesReadyPromise;
  return collection;
}
