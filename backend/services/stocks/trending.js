// "Trending" = stock pages opened most in the last 7 days (MongoDB, or memory as fallback).
import { SearchStat } from "../../models/SearchStat.js";
import { isMongoReady } from "../../config/db.js";

const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const memory = new Map(); // symbol -> { symbol, name, exchange, count, lastViewedAt }

export function recordView(stock) {
  if (!stock?.known) return;
  const now = new Date();
  const prev = memory.get(stock.symbol);
  memory.set(stock.symbol, {
    symbol: stock.symbol, name: stock.shortName, exchange: stock.exchange,
    count: (prev?.count || 0) + 1, lastViewedAt: now,
  });
  if (isMongoReady()) {
    SearchStat.updateOne(
      { symbol: stock.symbol },
      { $inc: { count: 1 }, $set: { name: stock.shortName, exchange: stock.exchange, lastViewedAt: now } },
      { upsert: true }
    ).catch((err) => console.warn("[trending] write failed:", err.message));
  }
}

export async function getTrending(limit = 8) {
  const since = new Date(Date.now() - WINDOW_MS);
  if (isMongoReady()) {
    try {
      const rows = await SearchStat.find({ lastViewedAt: { $gte: since } })
        .sort({ count: -1 })
        .limit(limit)
        .lean();
      return rows.map(({ symbol, name, exchange, count }) => ({ symbol, name, exchange, count }));
    } catch (err) {
      console.warn("[trending] read failed:", err.message);
    }
  }
  return [...memory.values()]
    .filter((r) => r.lastViewedAt >= since)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map(({ symbol, name, exchange, count }) => ({ symbol, name, exchange, count }));
}
