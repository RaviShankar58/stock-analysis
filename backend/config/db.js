import mongoose from "mongoose";

// MongoDB is optional in v2: it only backs the cache and the "trending" counter.
// Without MONGO_URI (or if the connection fails) the API runs on an in-memory cache.
export default async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.warn("MONGO_URI not set: running with the in-memory cache only.");
    return false;
  }
  try {
    const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return true;
  } catch (err) {
    console.error("MongoDB connection failed; continuing with the in-memory cache only:", err.message);
    return false;
  }
}

export const isMongoReady = () => mongoose.connection.readyState === 1;
