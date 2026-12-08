import mongoose from 'mongoose';
import { env } from './env.js';

let memoryReplSet = null;
let supportsTransactions = false;

export function isTransactionSupported() {
  return supportsTransactions;
}

export async function connectDB({ forceMemory = false } = {}) {
  mongoose.set('strictQuery', true);

  if (!forceMemory && env.useInMemoryDb !== 'true') {
    try {
      await mongoose.connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 2500,
      });
      // Detect whether connected MongoDB supports replica set transactions
      try {
        const admin = mongoose.connection.db.admin();
        const hello = await admin.command({ hello: 1 });
        supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
      } catch {
        supportsTransactions = false;
      }
      console.log(
        `[DB] Connected to MongoDB at ${env.mongodbUri} (transactions: ${supportsTransactions})`
      );
      return mongoose.connection;
    } catch (err) {
      if (env.useInMemoryDb === 'false') {
        throw err;
      }
      console.warn(
        `[DB] Local MongoDB unavailable (${err.message}). Starting in-memory MongoDB ReplicaSet...`
      );
    }
  }

  const { MongoMemoryReplSet } = await import('mongodb-memory-server');
  memoryReplSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  const memUri = memoryReplSet.getUri('ticket_orbit');
  await mongoose.connect(memUri);
  supportsTransactions = true;
  console.log(`[DB] Connected to in-memory MongoMemoryReplSet (transactions: true)`);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryReplSet) {
    await memoryReplSet.stop();
    memoryReplSet = null;
  }
}

/**
 * Runs work inside a MongoDB ACID transaction when replica set is available,
 * and falls back cleanly while still preserving index-level atomicity.
 */
export async function runInTransaction(workFn) {
  if (!supportsTransactions) {
    return workFn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
