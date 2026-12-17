import express from "express";
import { Account, MAX_FOLLOWED, publicFollowed } from "../models/Account.js";
import { accountsAvailable, requireAuth } from "../middleware/auth.js";
import { SYMBOL_RE, resolveStock } from "../services/stocks/catalog.js";
import { getStockNews } from "../services/news/index.js";

// Everything here belongs to the logged-in user.
const router = express.Router();
router.use(accountsAvailable, requireAuth);

const FEED_PER_STOCK = 10;
const FEED_MAX = 80;
const FEED_CONCURRENCY = 4;

const followedList = (account) => (account.followedStocks || []).map(publicFollowed);
const entryFor = (stock) => ({
  symbol: stock.symbol,
  name: stock.shortName || stock.name,
  ...(stock.exchange ? { exchange: stock.exchange } : {}),
  addedAt: new Date(),
});

function stockFromInput(raw) {
  const input = String(raw || "").trim();
  return SYMBOL_RE.test(input) ? resolveStock(input) : null;
}

async function reply(res, accountId, status = 200) {
  const account = await Account.findById(accountId);
  res.status(status).json({ stocks: followedList(account) });
}

// GET /api/me/stocks
router.get("/stocks", (req, res) => {
  res.json({ stocks: followedList(req.account) });
});

// PUT /api/me/stocks/:symbol -> follow (does nothing if already followed)
router.put("/stocks/:symbol", async (req, res) => {
  const stock = stockFromInput(req.params.symbol);
  if (!stock) return res.status(400).json({ error: "Invalid stock symbol." });

  const already = req.account.followedStocks.some((f) => f.symbol === stock.symbol);
  if (!already) {
    if (req.account.followedStocks.length >= MAX_FOLLOWED) {
      return res.status(400).json({ error: `You can follow up to ${MAX_FOLLOWED} stocks. Unfollow one to add another.` });
    }
    // the $ne guard keeps a double click from adding the same stock twice
    await Account.updateOne(
      { _id: req.account._id, "followedStocks.symbol": { $ne: stock.symbol } },
      { $push: { followedStocks: entryFor(stock) } }
    );
  }
  await reply(res, req.account._id, already ? 200 : 201);
});

// DELETE /api/me/stocks/:symbol -> unfollow
router.delete("/stocks/:symbol", async (req, res) => {
  const raw = String(req.params.symbol || "").trim();
  const resolved = stockFromInput(raw)?.symbol;
  await Account.updateOne(
    { _id: req.account._id },
    { $pull: { followedStocks: { symbol: { $in: [raw, resolved].filter(Boolean) } } } }
  );
  await reply(res, req.account._id);
});

// POST /api/me/stocks/import { stocks: [{ symbol }] } -> merge a browser watchlist after login
router.post("/stocks/import", async (req, res) => {
  const input = Array.isArray(req.body?.stocks) ? req.body.stocks.slice(0, MAX_FOLLOWED) : [];
  const have = new Set(req.account.followedStocks.map((f) => f.symbol));
  const toAdd = [];
  for (const item of input) {
    const stock = stockFromInput(item?.symbol);
    if (stock && !have.has(stock.symbol)) {
      have.add(stock.symbol);
      toAdd.push(entryFor(stock));
    }
  }
  if (toAdd.length) {
    await Account.updateOne(
      { _id: req.account._id },
      { $push: { followedStocks: { $each: toAdd, $slice: MAX_FOLLOWED } } }
    );
  }
  await reply(res, req.account._id);
});

// Run fn over items, at most `limit` at a time (keeps cold-cache fetches polite).
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// GET /api/me/feed -> latest news across all followed stocks, newest first
router.get("/feed", async (req, res) => {
  const followed = followedList(req.account);
  const results = await mapLimit(followed, FEED_CONCURRENCY, async (f) => {
    try {
      const news = await getStockNews(resolveStock(f.symbol));
      return { followed: f, items: news.items.slice(0, FEED_PER_STOCK), ok: true };
    } catch (err) {
      console.warn(`[feed] news failed for ${f.symbol}:`, err.message);
      return { followed: f, items: [], ok: false };
    }
  });

  // one story can mention two followed stocks: keep it once, tagged with both
  const byId = new Map();
  for (const { followed: f, items } of results) {
    for (const item of items) {
      const tag = { symbol: f.symbol, name: f.name };
      const seen = byId.get(item.id);
      if (seen) seen.stocks.push(tag);
      else byId.set(item.id, { ...item, stocks: [tag] });
    }
  }
  const items = [...byId.values()]
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0))
    .slice(0, FEED_MAX);

  res.json({
    items,
    stocks: results.map(({ followed: f, items: list, ok }) => ({ symbol: f.symbol, name: f.name, count: list.length, ok })),
    fetchedAt: new Date().toISOString(),
  });
});

export default router;
