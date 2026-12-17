// Best-effort price + 1-month history from Yahoo Finance's public chart endpoint.
// It is unofficial and rate-limited (HTTP 429 is common on shared hosts), so the
// app treats prices as optional: on any failure it returns null and the UI hides
// the price block. Set QUOTES_ENABLED=false to turn it off completely.
import { fetchJson } from "../../lib/http.js";
import { remember } from "../../lib/cache.js";

const enabled = () => (process.env.QUOTES_ENABLED || "true").toLowerCase() !== "false";
const round = (n) => (typeof n === "number" ? Math.round(n * 100) / 100 : null);

export async function getQuote(stock) {
  if (!enabled() || !stock.known) return null;
  return remember(
    `quote:${stock.symbol}`,
    (q) => (q ? 120 : 600), // failures are cached for 10 min so we don't keep hitting a 429
    async () => {
      try {
        const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(stock.symbol)}?range=1mo&interval=1d`;
        const data = await fetchJson(url, { timeoutMs: 6000 });
        const r = data?.chart?.result?.[0];
        if (!r?.meta) return null;

        const closes = r.indicators?.quote?.[0]?.close || [];
        const history = (r.timestamp || [])
          .map((t, i) => ({ t: t * 1000, c: round(closes[i]) }))
          .filter((p) => p.c != null);
        const price = round(r.meta.regularMarketPrice ?? history.at(-1)?.c);
        const previousClose = round(history.length >= 2 ? history.at(-2).c : r.meta.chartPreviousClose);
        if (price == null) return null;

        const change = previousClose != null ? round(price - previousClose) : null;
        return {
          price,
          previousClose,
          change,
          changePercent: change != null && previousClose ? round((change / previousClose) * 100) : null,
          currency: r.meta.currency || stock.currency,
          marketTime: r.meta.regularMarketTime ? r.meta.regularMarketTime * 1000 : null,
          history,
          source: "Yahoo Finance",
        };
      } catch (err) {
        console.warn(`[quote] ${stock.symbol}: ${err.message}`);
        return null;
      }
    }
  );
}
