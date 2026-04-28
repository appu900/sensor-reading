/**
 * lib/mongodb.js
 * Mongoose connection singleton — safe for Next.js hot-reload and serverless.
 * Uses global cache so the connection is reused across module re-evaluations.
 */

import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;
console.log(MONGODB_URI);

if (!MONGODB_URI) {
  throw new Error("MONGODB_URI is not set in .env.local");
}

// Reuse connection across Next.js hot-reloads and serverless warm invocations
const cache =
  global._mongoose ?? (global._mongoose = { conn: null, promise: null });

export async function connectDB() {
  if (cache.conn) return cache.conn;

  if (!cache.promise) {
    cache.promise = mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
    });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}
