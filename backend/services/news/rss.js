// Read any RSS/Atom feed (publisher feeds and Google News) into normalized articles.
import Parser from "rss-parser";
import { fetchText } from "../../lib/http.js";
import { remember } from "../../lib/cache.js";
import { hostOf, toArticle } from "./normalize.js";

const FEED_TTL_SECONDS = Number(process.env.FEED_CACHE_MINUTES || 10) * 60;

const parser = new Parser({
  customFields: {
    item: [
      ["source", "sourceMeta"],
      ["media:content", "mediaContent"],
      ["media:thumbnail", "mediaThumbnail"],
    ],
  },
});

function imageOf(item) {
  const pick = (x) => (x && (x.url || x.$?.url)) || null;
  return pick(item.enclosure) || pick(item.mediaContent) || pick(item.mediaThumbnail) || null;
}

function normalizeItem(item, feed) {
  const isGoogle = feed.provider === "google-news";
  let source = feed.name;
  let domain = null;
  let title = item.title || "";

  if (isGoogle) {
    // Google News puts the publisher in <source> and appends " - Publisher" to the title.
    const meta = item.sourceMeta;
    const publisher = (typeof meta === "string" ? meta : meta?._ || "").trim();
    domain = hostOf(meta?.$?.url || "") || null; // the real site; item.link is a Google redirect
    if (publisher) {
      const suffix = ` - ${publisher}`;
      if (title.endsWith(suffix)) title = title.slice(0, -suffix.length);
      // some publishers are listed as "https://site.com/" or "www.site.com"
      source = /^(https?:\/\/|www\.)/i.test(publisher)
        ? hostOf(publisher.startsWith("http") ? publisher : `https://${publisher}`) || publisher
        : publisher;
    }
  }

  return toArticle({
    title,
    url: item.link,
    source,
    // Google News descriptions only repeat the title + publisher, so skip them.
    snippet: isGoogle ? "" : item.contentSnippet || item.content || item.summary || "",
    publishedAt: item.isoDate || item.pubDate,
    image: imageOf(item),
    provider: feed.provider || "rss",
    domain,
  });
}

/**
 * Fetch one feed (cached). Never throws: returns { items, ok, error }.
 * Failed fetches are cached briefly so a blocked feed isn't hammered.
 */
export async function fetchFeed(feed) {
  return remember(
    `feed:${feed.url}`,
    (result) => (result.ok ? FEED_TTL_SECONDS : 120),
    async () => {
      try {
        const xml = await fetchText(feed.url, { headers: { Accept: "application/rss+xml, application/xml, text/xml, */*" } });
        const parsed = await parser.parseString(xml);
        let items = (parsed.items || []).map((it) => normalizeItem(it, feed)).filter(Boolean);
        if (feed.include) items = items.filter((a) => feed.include.test(a.url)); // optional URL allow-list
        return { ok: true, items };
      } catch (err) {
        console.warn(`[rss] ${feed.name} failed: ${err.message}`);
        return { ok: false, items: [], error: err.status ? `HTTP ${err.status}` : "unreachable" };
      }
    }
  );
}
