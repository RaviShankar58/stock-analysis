import mongoose from "mongoose";

// Generic key/value cache. MongoDB deletes expired rows itself (TTL index).
const cacheEntrySchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, minimize: false }
);

cacheEntrySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const CacheEntry = mongoose.model("CacheEntry", cacheEntrySchema);
