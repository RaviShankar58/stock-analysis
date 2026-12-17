// News aggregation: many sources in parallel -> merge -> de-duplicate -> sort.
import { getCountry, googleNewsSearch, stockNewsConfig } from "../../config/markets.js";
import { cacheGet, cacheSet, remember } from "../../lib/cache.js";
import { newsTerms, publicStock } from "../stocks/catalog.js";
import { apiHeadlines, apiStockNews } from "./apiSources.js";
import { fetchFeed } from "./rss.js";
import { capPerSource, dedupe, sortByDate, withinDays } from "./normalize.js";

const minutes = (envKey, fallback) => Number(process.env[envKey] || fallback) * 60;
const HEADLINES_TTL = minutes("HEADLINES_CACHE_MINUTES", 15);
const STOCK_NEWS_TTL = minutes("STOCK_NEWS_CACHE_MINUTES", 15);
const STALE_TTL = 24 * 60 * 60; // last good result, served if every source fails

// One row per source name for the UI ("Economic Times ✓ 12", "Moneycontrol ✗").
function sourceReport(results) {
  const map = new Map();
  for (const r of results) {
    const row = map.get(r.name) || { name: r.name, ok: false, count: 0 };
    row.ok = row.ok || r.ok;
    row.count += r.items.length;
    map.set(r.name, row);
  }
  return [...map.values()];
}

async function fetchFeeds(feeds) {
  return Promise.all(feeds.map(async (f) => ({ name: f.name, ...(await fetchFeed(f)) })));
}

async function withStaleFallback(key, compute, ttl, force) {
  const result = await remember(
    key,
    (r) => (r.items.length ? ttl : 60),
    async () => {
      const fresh = await compute();
      if (fresh.items.length) await cacheSet(`stale:${key}`, fresh, STALE_TTL);
      return fresh;
    },
    { force }
  );
  if (result.items.length) return result;
  const stale = await cacheGet(`stale:${key}`);
  return stale ? { ...stale, stale: true } : result;
}

// ---------------------------------------------------------------------------

export async function getHeadlines(countryCode, { force = false } = {}) {
  const country = getCountry(countryCode);
  return withStaleFallback(
    `headlines:${country.code}`,
    async () => {
      const results = [...(await fetchFeeds(country.feeds)), ...(await apiHeadlines(country))];
      let items = dedupe(sortByDate(results.flatMap((r) => r.items)));
      items = capPerSource(withinDays(items, 4), 10).slice(0, 60);
      return {
        country: { code: country.code, name: country.name, flag: country.flag },
        items,
        sources: sourceReport(results),
        fetchedAt: new Date().toISOString(),
      };
    },
    HEADLINES_TTL,
    force
  );
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function buildMatcher(terms) {
  const patterns = terms
    .filter((t) => t.length >= 3)
    .map((t) => new RegExp(`(^|[^a-z0-9])${escapeRegex(t)}($|[^a-z0-9])`, "i"));
  return (a) => patterns.some((p) => p.test(a.title) || p.test(a.snippet));
}

export async function getStockNews(stock, { force = false } = {}) {
  const cfg = stockNewsConfig(stock.country);
  const terms = newsTerms(stock);
  const quoted = terms.map((t) => `"${t}"`).join(" OR ");
  const query = stock.known
    ? `(${quoted}) (share OR shares OR stock OR results) when:14d`
    : `"${stock.name}" when:14d`;

  return withStaleFallback(
    `stocknews:${stock.symbol.toUpperCase()}`,
    async () => {
      const matches = buildMatcher(terms);
      const [google, publishers, apis] = await Promise.all([
        fetchFeeds([googleNewsSearch(query, cfg.edition)]),
        // publisher feeds are general market news: keep only items that mention the stock
        fetchFeeds(cfg.feeds).then((rs) => rs.map((r) => ({ ...r, items: r.items.filter(matches) }))),
        apiStockNews({ query: terms[0], gnewsCountry: cfg.gnewsCountry, country: stock.known ? stock.country : null }),
      ]);
      const results = [...google, ...publishers, ...apis];
      const items = withinDays(dedupe(sortByDate(results.flatMap((r) => r.items))), 30).slice(0, 40);
      return {
        stock: publicStock(stock),
        items,
        sources: sourceReport(results),
        query,
        fetchedAt: new Date().toISOString(),
      };
    },
    STOCK_NEWS_TTL,
    force
  );
}
