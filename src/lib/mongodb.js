import { MongoClient } from 'mongodb';

const DEFAULT_DB_NAME = 'paradisa_tracker';

export async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      'MONGODB_URI belum diatur. Buat file .env.local (lokal) atau tambahkan di Environment Variables Vercel.'
    );
  }

  if (!globalThis._mongoClientPromise) {
    const client = new MongoClient(uri);
    globalThis._mongoClientPromise = client.connect().catch((err) => {
      globalThis._mongoClientPromise = null;
      throw err;
    });
  }

  const client = await globalThis._mongoClientPromise;
  const dbName = process.env.MONGODB_DB || DEFAULT_DB_NAME;
  const db = client.db(dbName);

  if (!globalThis._mongoIndexesReady) {
    globalThis._mongoIndexesReady = true;
    Promise.all([
      db.collection('transactions').createIndex({ month: 1, date: -1 }),
      db.collection('transactions').createIndex({ date: -1, createdAt: -1 }),
      db.collection('budgets').createIndex({ month: 1 }, { unique: true }),
      db.collection('recurring').createIndex({ dayOfMonth: 1 }),
      db.collection('goals').createIndex({ createdAt: -1 })
    ]).catch(() => {
      globalThis._mongoIndexesReady = false;
    });
  }

  return db;
}
