import express from "express";
import rateLimit from "express-rate-limit";
import { SYMBOL_RE, popularStocks, publicStock, resolveStock, searchStocks } from "../services/stocks/catalog.js";
import { getQuote } from "../services/stocks/quote.js";
import { getTrending, recordView } from "../services/stocks/trending.js";
import { getStockNews } from "../services/news/index.js";
import { getCachedAnalysis, getStockAnalysis } from "../services/ai/stockAnalysis.js";

const router = express.Router();

// AI calls use free-tier quota, so they get their own limits (per IP).
const analysisLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => req.query.cached === "1",
  message: { error: "Too many analysis requests. Please wait a few minutes." },
});
const refreshLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => req.query.refresh !== "1",
  message: { error: "You can force a fresh analysis 5 times per 10 minutes." },
});

function stockFromParams(req, res) {
  const raw = String(req.params.symbol || "").trim();
  if (!SYMBOL_RE.test(raw)) {
    res.status(400).json({ error: "Invalid stock symbol." });
    return null;
  }
  return resolveStock(raw);
}

// GET /api/stocks/search?q=reli
router.get("/search", (req, res) => {
  const q = String(req.query.q || "").slice(0, 50);
  res.json({ query: q, results: searchStocks(q, 8) });
});

// GET /api/stocks/popular
router.get("/popular", (req, res) => {
  res.set("Cache-Control", "public, max-age=3600");
  res.json(popularStocks());
});

// GET /api/stocks/trending
router.get("/trending", async (req, res) => {
  res.json({ results: await getTrending(8) });
});

// GET /api/stocks/:symbol[?track=0] -> stock info + price (price may be null)
// track=0 is used by the watchlist so background price checks don't count as "trending".
router.get("/:symbol", async (req, res) => {
  const stock = stockFromParams(req, res);
  if (!stock) return;
  if (req.query.track !== "0") recordView(stock);
  res.json({ stock: publicStock(stock), quote: await getQuote(stock) });
});

// GET /api/stocks/:symbol/news[?refresh=1]
router.get("/:symbol/news", refreshLimiter, async (req, res) => {
  const stock = stockFromParams(req, res);
  if (!stock) return;
  res.json(await getStockNews(stock, { force: req.query.refresh === "1" }));
});

// GET /api/stocks/:symbol/analysis[?refresh=1 | ?cached=1]
// AI tokens are spent only when the user clicks "Get AI insights" (no `cached`).
// ?cached=1 returns a saved analysis if there is one, without calling the AI.
router.get("/:symbol/analysis", analysisLimiter, refreshLimiter, async (req, res) => {
  const stock = stockFromParams(req, res);
  if (!stock) return;
  if (req.query.cached === "1") {
    return res.json((await getCachedAnalysis(stock)) || { symbol: stock.symbol, notGenerated: true });
  }
  const force = req.query.refresh === "1";
  const news = await getStockNews(stock);
  res.json(await getStockAnalysis(stock, news.items, { force }));
});

export default router;
