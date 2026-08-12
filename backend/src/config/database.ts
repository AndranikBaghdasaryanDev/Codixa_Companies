import 'dotenv/config';
import mongoose from 'mongoose';

/**
 * MongoDB Atlas connection.
 *
 * `MONGODB_URI` is read here rather than through `config/env.ts` so scripts such
 * as the importer can connect with only a database URI configured, without
 * being blocked by JWT secrets they never use.
 */

let connected = false;

export async function connectDatabase(uri = process.env.MONGODB_URI): Promise<typeof mongoose> {
  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Copy backend/.env.example to backend/.env and add your MongoDB Atlas connection string.',
    );
  }
  if (connected) return mongoose;

  mongoose.set('strictQuery', true);

  // NOTE on §54 (MongoDB injection protection): `sanitizeFilter: true` is NOT
  // set globally. It wraps every object-valued filter in `$eq`, which silently
  // breaks the legitimate `$in` / `$gte` / `$ne` operators the company filters
  // of §11 are built on. Injection is instead prevented at the boundary: every
  // request's query and body is parsed by a zod schema in `validators/`, so a
  // raw `req.query` object never reaches a repository. Where a filter really is
  // assembled from user text, the repository applies `sanitizeFilter` locally.

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15_000,
    maxPoolSize: 10,
    autoIndex: process.env.NODE_ENV !== 'production',
  });

  connected = true;
  const { host, name } = mongoose.connection;
  console.log(`  MongoDB connected: ${host}/${name}`);
  return mongoose;
}

export async function disconnectDatabase(): Promise<void> {
  if (!connected) return;
  await mongoose.disconnect();
  connected = false;
}

export async function syncIndexes(): Promise<void> {
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
}
