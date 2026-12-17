// Every stock the app knows about, plus fast in-memory search for autocomplete.
// Indian stocks: NSE's public equity list (data/nse-equities.json, refresh with
// `npm run update:symbols`). US/global: the curated list in data/popular.js.
import { readFileSync } from "node:fs";
import { ALIASES, GLOBAL_STOCKS, POPULAR_GLOBAL, POPULAR_IN } from "../../data/popular.js";

const nse = JSON.parse(readFileSync(new URL("../../data/nse-equities.json", import.meta.url), "utf8"));

const SUFFIXES = /\b(limited|ltd|inc|incorporated|corporation|corp|company|co|plc|holdings?)\b\.?/gi;

export function cleanName(name = "") {
  const cleaned = name
    .replace(/\(india\)/gi, "")
    .replace(SUFFIXES, "")
    .replace(/\s+/g, " ")
    .replace(/[\s,&.-]+$/, "")
    .trim();
  return cleaned || name;
}

// NSE writes some names in ALL CAPS ("ETERNAL LIMITED"); make those readable.
function readable(name) {
  if (name !== name.toUpperCase()) return name;
  return name.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

const popularIn = new Set(POPULAR_IN);
const popularGlobal = new Set(POPULAR_GLOBAL);

const STOCKS = [
  ...nse.rows.map(([ticker, rawName]) => {
    const name = readable(rawName);
    return {
      symbol: `${ticker}.NS`, ticker, name, shortName: cleanName(name),
      exchange: "NSE", country: "IN", currency: "INR",
      aliases: ALIASES[ticker] || [], popular: popularIn.has(ticker), known: true,
    };
  }),
  ...GLOBAL_STOCKS.map(([ticker, name, exchange]) => ({
    symbol: ticker, ticker, name, shortName: cleanName(name),
    exchange, country: "US", currency: "USD",
    aliases: [], popular: popularGlobal.has(ticker), known: true,
  })),
];

const bySymbol = new Map(STOCKS.map((s) => [s.symbol.toUpperCase(), s]));
const byTicker = new Map();
for (const s of STOCKS) if (!byTicker.has(s.ticker.toUpperCase())) byTicker.set(s.ticker.toUpperCase(), s);

// Precomputed lowercase fields for search.
const INDEX = STOCKS.map((s) => ({
  stock: s,
  T: s.ticker.toUpperCase(),
  name: s.name.toLowerCase(),
  short: s.shortName.toLowerCase(),
  words: s.name.toLowerCase().split(/[\s&().,-]+/).filter(Boolean),
  aliases: s.aliases.map((a) => a.toLowerCase()),
}));

function score(entry, Q, q) {
  let best = 0;
  if (entry.T === Q) best = 100;
  else if (entry.T.startsWith(Q)) best = 75 - Math.min(15, entry.T.length - Q.length);
  if (entry.aliases.includes(q)) best = Math.max(best, 92);
  else if (entry.aliases.some((a) => a.startsWith(q))) best = Math.max(best, 70);
  if (entry.short.startsWith(q)) best = Math.max(best, 72);
  else if (entry.words.some((w) => w.startsWith(q))) best = Math.max(best, 55);
  else if (q.length >= 3 && entry.name.includes(q)) best = Math.max(best, 35);
  if (best > 0 && entry.stock.popular) best += 12;
  return best;
}

/** Public, JSON-safe view of a stock. */
export function publicStock(s) {
  const { symbol, ticker, name, shortName, exchange, country, currency, known } = s;
  return { symbol, ticker, name, shortName, exchange, country, currency, known };
}

export function searchStocks(query, limit = 8) {
  const q = String(query || "").trim().toLowerCase().replace(/\.(ns|bo)$/, "");
  if (!q) return [];
  const Q = q.toUpperCase();
  return INDEX.map((e) => ({ e, s: score(e, Q, q) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.e.T.length - b.e.T.length)
    .slice(0, limit)
    .map((x) => publicStock(x.e.stock));
}

// What a stock URL segment may contain: RELIANCE.NS, M&M.NS, BRK-B, or a free-text company name.
export const SYMBOL_RE = /^[\w .&^-]{1,60}$/;

/**
 * Find a stock by symbol ("RELIANCE.NS", "AAPL") or bare NSE ticker ("RELIANCE").
 * Unknown input becomes a free-text "topic" so the news search still works.
 */
export function resolveStock(input) {
  const raw = String(input || "").trim();
  const upper = raw.toUpperCase();
  const hit = bySymbol.get(upper) || byTicker.get(upper.replace(/\.(NS|BO)$/, ""));
  if (hit) return hit;

  // "Adani Green" -> ADANIGREEN.NS when the name (or an alias) clearly starts with the input
  const lower = raw.toLowerCase();
  if (lower.length >= 4) {
    const best = searchStocks(raw, 1)[0];
    const s = best && bySymbol.get(best.symbol.toUpperCase());
    if (s && [s.shortName, ...s.aliases].some((n) => n.toLowerCase().startsWith(lower))) return s;
  }

  return {
    symbol: raw, ticker: upper, name: raw, shortName: raw,
    exchange: null, country: "IN", currency: null, aliases: [], popular: false, known: false,
  };
}

/** Names to search the news for: short name + known aliases (+ US ticker). */
export function newsTerms(stock) {
  const terms = [stock.shortName, ...(stock.aliases || [])];
  if (stock.country === "US" && stock.ticker.length >= 3) terms.push(stock.ticker);
  return [...new Set(terms.filter(Boolean))].slice(0, 4);
}

export function popularStocks() {
  const pick = (symbols) => symbols.map((s) => bySymbol.get(s)).filter(Boolean).map(publicStock);
  return {
    india: pick(POPULAR_IN.slice(0, 12).map((t) => `${t}.NS`)),
    global: pick(POPULAR_GLOBAL),
  };
}

export const catalogInfo = { nseCount: nse.rows.length, nseUpdatedAt: nse.updatedAt, globalCount: GLOBAL_STOCKS.length };
