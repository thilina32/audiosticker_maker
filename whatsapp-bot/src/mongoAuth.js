import { MongoClient } from 'mongodb';
import { initAuthCreds, BufferJSON, proto } from 'baileys';

let clientPromise = null;
let stickerIndexReady = false;

async function getDatabase(mongoUri = process.env.MONGODB_URI) {
  if (!mongoUri) {
    throw new Error('MONGODB_URI environment variable is missing.');
  }

  if (!clientPromise) {
    const client = new MongoClient(mongoUri);
    clientPromise = client.connect().catch((err) => {
      clientPromise = null;
      throw err;
    });
  }

  const client = await clientPromise;
  return client.db('whatsapp_bot');
}

export async function getStickersCollection() {
  const db = await getDatabase();
  const collection = db.collection('stickers');

  if (!stickerIndexReady) {
    await Promise.all([
      collection.createIndex({ id: 1 }, { unique: true }),
      collection.createIndex({ createdAt: -1, _id: -1 }),
      collection.createIndex({ hasSound: 1, createdAt: -1 }),
      collection.createIndex({ isAnimated: 1, createdAt: -1 }),
      collection.createIndex({ tags: 1 }),
    ]);
    stickerIndexReady = true;
  }

  return collection;
}

export async function useMongoDBAuthState(mongoUri) {
  const db = await getDatabase(mongoUri);
  const collection = db.collection('auth_state');

  const writeData = (data, id) => {
    return collection.replaceOne(
      { _id: id },
      { _id: id, data: JSON.stringify(data, BufferJSON.replacer) },
      { upsert: true }
    );
  };

  const readData = async (id) => {
    const doc = await collection.findOne({ _id: id });
    if (!doc) return null;
    return JSON.parse(doc.data, BufferJSON.reviver);
  };

  const removeData = async (id) => {
    await collection.deleteOne({ _id: id });
  };

  const creds = (await readData('creds')) || initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data = {};
          await Promise.all(
            ids.map(async (id) => {
              let value = await readData(`${type}-${id}`);
              if (type === 'app-state-sync-key' && value) {
                value = proto.Message.AppStateSyncKeyData.fromObject(value);
              }
              data[id] = value;
            })
          );
          return data;
        },
        set: async (data) => {
          const tasks = [];
          for (const category in data) {
            for (const id in data[category]) {
              const value = data[category][id];
              const key = `${category}-${id}`;
              tasks.push(value ? writeData(value, key) : removeData(key));
            }
          }
          await Promise.all(tasks);
        },
      },
    },
    saveCreds: () => writeData(creds, 'creds'),
    clearAuth: () => collection.deleteMany({}),
  };
}