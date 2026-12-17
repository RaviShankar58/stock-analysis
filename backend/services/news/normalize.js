// Helpers that turn items from many sources into one clean, de-duplicated list.
import crypto from "node:crypto";

export function makeId(item) {
  return crypto.createHash("sha1").update(item.url || item.title || "").digest("hex").slice(0, 12);
}

export function stripHtml(html = "") {
  return String(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function truncate(text = "", max = 280) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20))}…`;
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

// Comparable key for a headline, so the same story from two sources is merged.
export function titleKey(title = "") {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 10)
    .join(" ");
}

// "The Economic Times" and "Economic Times" are the same publisher.
export function sourceKey(source = "") {
  return source.toLowerCase().replace(/^the\s+/, "").replace(/\.com$/, "").replace(/[^a-z0-9]/g, "");
}

// Quote pages and aggregator stubs that show up in search results but aren't news.
const JUNK_TITLE = [
  /share price,.*stock price/i,
  /stock price (today|live)|live (share|stock) price/i,
  /\bon TradingView, \d{4}-\d{2}-\d{2}/i,
];

/** Build one normalized article. Returns null if it has no title or is junk. */
export function toArticle({ title, url, source, snippet, publishedAt, image, provider, domain }) {
  const cleanTitle = stripHtml(title || "");
  if (!cleanTitle || JUNK_TITLE.some((re) => re.test(cleanTitle))) return null;
  let text = truncate(stripHtml(snippet || ""), 320);
  // many feeds repeat the headline as the description
  if (text && titleKey(text).startsWith(titleKey(cleanTitle))) text = "";
  const date = publishedAt ? new Date(publishedAt) : null;
  const article = {
    title: cleanTitle,
    url: url || "",
    source: source || hostOf(url) || "Unknown",
    domain: domain || hostOf(url),
    snippet: text,
    publishedAt: date && !Number.isNaN(date.getTime()) ? date.toISOString() : null,
    image: image || null,
    provider: provider || "rss",
  };
  article.id = makeId(article);
  return article;
}

/** Merge duplicates (same URL or same headline); remember who else reported it. */
export function dedupe(items) {
  const byKey = new Map();
  const out = [];
  for (const item of items) {
    if (!item) continue;
    const keys = [item.url && `u:${item.url}`, `t:${titleKey(item.title)}`].filter(Boolean);
    const existing = keys.map((k) => byKey.get(k)).find(Boolean);
    if (existing) {
      if (!existing.snippet && item.snippet) existing.snippet = item.snippet;
      if (!existing.image && item.image) existing.image = item.image;
      const known = [existing.source, ...existing.alsoReportedBy].map(sourceKey);
      if (!known.includes(sourceKey(item.source))) existing.alsoReportedBy.push(item.source);
      continue;
    }
    const copy = { ...item, alsoReportedBy: [] };
    keys.forEach((k) => byKey.set(k, copy));
    out.push(copy);
  }
  return out;
}

export function sortByDate(items) {
  return [...items].sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""));
}

export function withinDays(items, days) {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return items.filter((a) => !a.publishedAt || new Date(a.publishedAt).getTime() >= cutoff);
}

/** Keep at most `max` items per source so one busy feed can't fill the page. */
export function capPerSource(items, max) {
  const counts = {};
  return items.filter((a) => {
    counts[a.source] = (counts[a.source] || 0) + 1;
    return counts[a.source] <= max;
  });
}
