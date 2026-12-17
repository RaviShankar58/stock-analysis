// Turns a stock's recent headlines into a "trade-offs" view:
// sentiment, risk level, bull vs bear points, red flags, key events — each cited to its articles.
// Deliberately no buy/sell call: this is a news digest, not investment advice.
import { cacheGet, remember } from "../../lib/cache.js";
import { newsTerms } from "../stocks/catalog.js";
import { chatJson } from "./llm.js";

const AI_TTL = Number(process.env.ANALYSIS_CACHE_MINUTES || 180) * 60;
const HEURISTIC_TTL = 15 * 60; // retry the AI sooner when we had to fall back
const MAX_ARTICLES = 15;

const SENTIMENTS = ["bullish", "bearish", "neutral", "mixed"];
const RISK_LEVELS = ["low", "moderate", "elevated", "high"];
const SEVERITIES = ["low", "medium", "high"];
const EVENT_TYPES = ["earnings", "deal", "regulatory", "legal", "management", "rating", "product", "macro", "other"];
const ARTICLE_LABELS = ["positive", "negative", "neutral"];

const SYSTEM_PROMPT = `You are a careful equity research assistant. You read recent news about one listed company and explain what it means for someone who holds or follows the stock.
Rules:
- Use ONLY the numbered articles provided. Never invent facts, numbers, dates or events.
- Cite articles by their numbers. Every point must cite at least one article.
- Do not recommend buying, selling or holding, and do not give price targets.
- Ignore articles that are not really about this company.
- Reply with a single JSON object and nothing else.`;

function buildUserPrompt(stock, articles) {
  const list = articles
    .map((a, i) => {
      const date = a.publishedAt ? a.publishedAt.slice(0, 10) : "unknown date";
      const snippet = a.snippet ? `\n    ${a.snippet}` : "";
      return `[${i + 1}] ${date} · ${a.source} · ${a.title}${snippet}`;
    })
    .join("\n");

  const where = [stock.ticker, stock.exchange, stock.country].filter(Boolean).join(", ");
  return `Company: ${stock.shortName}${where ? ` (${where})` : ""}
Today: ${new Date().toISOString().slice(0, 10)}

Articles (newest first):
${list}

Return JSON with exactly these keys:
{
  "summary": "2-3 sentences on what the news flow says about the company right now",
  "sentiment": "bullish" | "bearish" | "neutral" | "mixed",
  "sentimentScore": integer from -100 (very negative) to 100 (very positive),
  "confidence": integer 0-100 (how much the available news supports your read),
  "riskLevel": "low" | "moderate" | "elevated" | "high",
  "riskReason": "one sentence explaining the risk level",
  "bullPoints": [{ "point": "short positive factor", "sources": [article numbers] }],
  "bearPoints": [{ "point": "short negative factor or risk", "sources": [article numbers] }],
  "redFlags": [{ "flag": "serious warning sign (e.g. fraud probe, default, regulator action, auditor exit)", "severity": "low" | "medium" | "high", "sources": [article numbers] }],
  "keyEvents": [{ "type": ${EVENT_TYPES.map((t) => `"${t}"`).join(" | ")}, "title": "short event description", "sources": [article numbers] }],
  "watchNext": ["upcoming item worth watching, only if the articles mention it"],
  "articleSentiment": { "1": "positive" | "negative" | "neutral", "2": "..." },
  "irrelevant": [numbers of articles that are not about this company]
}
Limits: up to 4 bullPoints, up to 4 bearPoints, up to 5 keyEvents, up to 3 watchNext. redFlags only for genuinely serious issues (usually empty).`;
}

// ---- validation of the model's JSON ---------------------------------------

const oneOf = (value, allowed, fallback) => {
  const v = String(value || "").toLowerCase().trim();
  return allowed.includes(v) ? v : fallback;
};
const clampInt = (value, min, max, fallback) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const text = (v, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function citeList(value, count) {
  const nums = Array.isArray(value) ? value : [value];
  return [...new Set(nums.map((n) => parseInt(n, 10)).filter((n) => n >= 1 && n <= count))];
}

function normalizeAi(raw, articles) {
  const n = articles.length;
  const points = (list, field, extra = () => ({})) =>
    (Array.isArray(list) ? list : [])
      .map((x) => ({ text: text(x?.[field]), sources: citeList(x?.sources, n), ...extra(x) }))
      .filter((x) => x.text);

  const articleSentiment = {};
  for (const [k, v] of Object.entries(raw.articleSentiment || {})) {
    const idx = parseInt(k, 10);
    if (idx >= 1 && idx <= n) articleSentiment[articles[idx - 1].id] = oneOf(v, ARTICLE_LABELS, "neutral");
  }

  return {
    summary: text(raw.summary, 800),
    sentiment: oneOf(raw.sentiment, SENTIMENTS, "neutral"),
    sentimentScore: clampInt(raw.sentimentScore, -100, 100, 0),
    confidence: clampInt(raw.confidence, 0, 100, 50),
    riskLevel: oneOf(raw.riskLevel, RISK_LEVELS, "moderate"),
    riskReason: text(raw.riskReason),
    bullPoints: points(raw.bullPoints, "point").slice(0, 4),
    bearPoints: points(raw.bearPoints, "point").slice(0, 4),
    redFlags: points(raw.redFlags, "flag", (x) => ({ severity: oneOf(x?.severity, SEVERITIES, "medium") })).slice(0, 4),
    keyEvents: points(raw.keyEvents, "title", (x) => ({ type: oneOf(x?.type, EVENT_TYPES, "other") })).slice(0, 5),
    watchNext: (Array.isArray(raw.watchNext) ? raw.watchNext : []).map((w) => text(w, 200)).filter(Boolean).slice(0, 3),
    articleSentiment,
    irrelevant: citeList(raw.irrelevant, n).map((i) => articles[i - 1].id),
  };
}

// ---- keyword fallback (no AI key, or every provider failed) ---------------

const POSITIVE = /\b(surge[sd]?|soar(s|ed)?|jump(s|ed)?|climb(s|ed)?|rall(y|ies|ied)|gain(s|ed)?|rise[sn]?|rising|beat(s)?|record (high|profit|revenue|sales)|upgrade[sd]?|outperform|upside|target (raised|hiked)|raises? target|order win|wins?|bags?|profit (rises|jumps|up|grows)|growth|expan(d|ds|sion)|acquir(e|es|ed)|acquisition|partnership|dividend|bonus|buyback|approval|approved|strong|bullish|overweight)\b/i;
const NEGATIVE = /\b(plunge[sd]?|slump(s|ed)?|crash(es|ed)?|tumble[sd]?|sink(s)?|sank|falls?|fallen|fell|drop(s|ped)?|decline[sd]?|slide[sd]?|loss(es)?|miss(es|ed)?|downgrade[sd]?|underperform|underweight|downside|target (cut|lowered)|weak(er|ness)?|cuts?|probe|investigation|raid|fraud|penalty|fined?|lawsuit|sued|default|resign(s|ed|ation)?|ban(s|ned)?|warning|slowdown|layoffs?|delay(s|ed)?|bearish|sell-?off)\b/i;
const SEVERE = /\b(fraud|default|insolvency|bankruptcy|raid|arrest(ed)?|probe|investigation|money laundering|forensic audit|auditor resign\w*|sebi (order|ban|notice)|show[- ]cause)\b/i;

function heuristic(articles, terms = []) {
  // headlines that actually name the company make better bull/bear points
  const names = terms.filter((t) => t.length >= 3).map((t) => t.toLowerCase());
  const mentions = (a) => !names.length || names.some((n) => a.title.toLowerCase().includes(n));
  const labels = articles.map((a) => {
    const t = `${a.title} ${a.snippet}`;
    const pos = POSITIVE.test(t);
    const neg = NEGATIVE.test(t);
    return pos && !neg ? "positive" : neg && !pos ? "negative" : "neutral";
  });
  const count = (l) => labels.filter((x) => x === l).length;
  const pos = count("positive");
  const neg = count("negative");
  const severe = articles.map((a, i) => ({ a, i })).filter(({ a }) => SEVERE.test(`${a.title} ${a.snippet}`));
  const score = Math.round((100 * (pos - neg)) / Math.max(1, articles.length));
  const negShare = neg / Math.max(1, articles.length);

  const riskLevel = severe.length >= 2 ? "high" : severe.length === 1 || negShare > 0.5 ? "elevated" : negShare > 0.3 ? "moderate" : "low";
  const pick = (label) =>
    labels
      .map((l, i) => ({ l, i }))
      .filter((x) => x.l === label && mentions(articles[x.i]))
      .slice(0, 3)
      .map(({ i }) => ({ text: articles[i].title, sources: [i + 1] }));
  const sources = new Set(articles.map((a) => a.source)).size;

  return {
    summary: `Keyword scan of ${articles.length} recent headlines from ${sources} source${sources === 1 ? "" : "s"}: ${pos} lean positive, ${neg} lean negative, ${articles.length - pos - neg} neutral. Add an AI provider key for a written analysis.`,
    sentiment: score > 20 ? "bullish" : score < -20 ? "bearish" : pos && neg ? "mixed" : "neutral",
    sentimentScore: score,
    confidence: 25,
    riskLevel,
    riskReason: severe.length
      ? `${severe.length} headline(s) mention serious issues such as probes, fraud or defaults.`
      : `Based on the share of negative headlines (${Math.round(negShare * 100)}%).`,
    bullPoints: pick("positive"),
    bearPoints: pick("negative"),
    redFlags: severe.slice(0, 3).map(({ a, i }) => ({ text: a.title, sources: [i + 1], severity: "high" })),
    keyEvents: [],
    watchNext: [],
    articleSentiment: Object.fromEntries(articles.map((a, i) => [a.id, labels[i]])),
    irrelevant: [],
  };
}

// ---------------------------------------------------------------------------

const cacheKey = (stock) => `analysis:${stock.symbol.toUpperCase()}`;

/** A previously generated analysis, or null. Never calls the AI (costs no tokens). */
export async function getCachedAnalysis(stock) {
  return (await cacheGet(cacheKey(stock))) ?? null;
}

export async function getStockAnalysis(stock, articles, { force = false } = {}) {
  const picked = articles.slice(0, MAX_ARTICLES);
  const sources = picked.map((a, i) => ({
    n: i + 1, id: a.id, title: a.title, url: a.url, source: a.source, publishedAt: a.publishedAt,
  }));
  const base = {
    symbol: stock.symbol,
    articleCount: picked.length,
    sourceCount: new Set(picked.map((a) => a.source)).size,
    sources,
    disclaimer: "Generated automatically from news headlines. Not investment advice; check the sources and do your own research.",
  };

  if (!picked.length) {
    return { ...base, engine: "none", generatedAt: new Date().toISOString(), summary: "No recent news found for this stock." };
  }

  return remember(
    cacheKey(stock),
    (r) => (r.engine === "ai" ? AI_TTL : HEURISTIC_TTL),
    async () => {
      try {
        const res = await chatJson({ system: SYSTEM_PROMPT, user: buildUserPrompt(stock, picked) });
        return {
          ...base, ...normalizeAi(res.data, picked),
          engine: "ai", provider: res.providerLabel, model: res.model, generatedAt: new Date().toISOString(),
        };
      } catch (err) {
        return {
          ...base, ...heuristic(picked, newsTerms(stock)),
          engine: "heuristic", fallbackReason: err.message, generatedAt: new Date().toISOString(),
        };
      }
    },
    { force }
  );
}
