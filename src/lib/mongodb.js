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
    const client = new MongoClient(uri, { maxPoolSize: 10 });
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
    Promise.allSettled([
      db.collection('transactions').createIndex({ month: 1, date: -1 }),
      db.collection('transactions').createIndex({ date: -1, createdAt: -1 }),
      db.collection('transactions').createIndex({ userId: 1, date: -1 }),
      db.collection('transactions').createIndex({ type: 1, date: -1 }),
      db.collection('transactions').createIndex({ category: 1, date: -1 }),
      db.collection('transactions').createIndex({ tag: 1 }),
      db.collection('budgets').createIndex({ month: 1 }, { unique: true }),
      db.collection('settings').createIndex({ key: 1 }, { unique: true }),
      db.collection('recurring').createIndex({ dayOfMonth: 1 }),
      db.collection('goals').createIndex({ createdAt: -1 }),
      db.collection('debts').createIndex({ status: 1, dueDate: 1 }),
      db.collection('debts').createIndex({ createdAt: -1 }),
      db.collection('users').createIndex({ pinLookup: 1 }, { unique: true }),
      db.collection('transaction_types').createIndex({ key: 1 }, { unique: true }),
      db.collection('categories').createIndex({ type: 1, name: 1 }, { unique: true }),
      db.collection('wallets').createIndex({ name: 1 }, { unique: true }),
      db.collection('master_items').createIndex({ group: 1, key: 1 }, { unique: true }),
      db.collection('master_items').createIndex({ group: 1, sortOrder: 1, name: 1 })
    ]).catch(() => {
      globalThis._mongoIndexesReady = false;
    });
  }

  return db;
}
