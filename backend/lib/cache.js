// Two-level cache: in-process memory first, then MongoDB (if connected) so the
// cache survives restarts (e.g. Render's free tier going to sleep).
import { CacheEntry } from "../models/CacheEntry.js";
import { isMongoReady } from "../config/db.js";

const MAX_MEMORY_ENTRIES = Number(process.env.CACHE_MAX_ENTRIES || 500);

const memory = new Map(); // key -> { value, expiresAt }
const pending = new Map(); // key -> Promise (so concurrent callers share one fetch)

function memGet(key) {
  const hit = memory.get(key);
  if (!hit) return undefined;
  if (hit.expiresAt <= Date.now()) {
    memory.delete(key);
    return undefined;
  }
  // re-insert to keep recently used keys at the end (simple LRU)
  memory.delete(key);
  memory.set(key, hit);
  return hit.value;
}

function memSet(key, value, expiresAt) {
  memory.delete(key);
  memory.set(key, { value, expiresAt });
  while (memory.size > MAX_MEMORY_ENTRIES) {
    memory.delete(memory.keys().next().value);
  }
}

export async function cacheGet(key) {
  const hit = memGet(key);
  if (hit !== undefined) return hit;
  if (!isMongoReady()) return undefined;
  try {
    const doc = await CacheEntry.findOne({ key }).lean();
    if (doc && new Date(doc.expiresAt).getTime() > Date.now()) {
      memSet(key, doc.value, new Date(doc.expiresAt).getTime());
      return doc.value;
    }
  } catch (err) {
    console.warn(`[cache] read failed for ${key}:`, err.message);
  }
  return undefined;
}

export async function cacheSet(key, value, ttlSeconds) {
  if (!ttlSeconds || ttlSeconds <= 0) return;
  const expiresAt = Date.now() + ttlSeconds * 1000;
  memSet(key, value, expiresAt);
  if (isMongoReady()) {
    CacheEntry.updateOne(
      { key },
      { $set: { value, expiresAt: new Date(expiresAt) } },
      { upsert: true }
    ).catch((err) => console.warn(`[cache] write failed for ${key}:`, err.message));
  }
}

/**
 * Return the cached value for `key`, or run `compute()` once and cache it.
 * `ttl` is seconds, or a function (value) => seconds; 0 means "don't cache".
 */
export async function remember(key, ttl, compute, { force = false } = {}) {
  if (!force) {
    const hit = await cacheGet(key);
    if (hit !== undefined) return hit;
  }
  if (pending.has(key)) return pending.get(key);

  const job = (async () => {
    try {
      const value = await compute();
      const seconds = typeof ttl === "function" ? ttl(value) : ttl;
      if (value !== undefined) await cacheSet(key, value, seconds);
      return value;
    } finally {
      pending.delete(key);
    }
  })();
  pending.set(key, job);
  return job;
}
