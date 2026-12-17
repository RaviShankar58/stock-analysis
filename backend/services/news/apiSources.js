// Optional news APIs. Each one is used only when its API key is set in .env.
// Free tiers (check the sites for current limits):
//   GNews       https://gnews.io        GNEWS_API_KEY
//   Marketaux   https://marketaux.com   MARKETAUX_API_KEY
//   NewsData.io https://newsdata.io     NEWSDATA_API_KEY
import { fetchJson } from "../../lib/http.js";
import { toArticle } from "./normalize.js";

const env = (k) => (process.env[k] || "").trim();

export function enabledApiSources() {
  return [
    env("GNEWS_API_KEY") && "gnews",
    env("MARKETAUX_API_KEY") && "marketaux",
    env("NEWSDATA_API_KEY") && "newsdata",
  ].filter(Boolean);
}

async function safe(name, fn) {
  try {
    return { name, ok: true, items: await fn() };
  } catch (err) {
    console.warn(`[news-api] ${name} failed: ${err.message}`);
    return { name, ok: false, items: [], error: err.status ? `HTTP ${err.status}` : "unreachable" };
  }
}

function gnewsItems(data) {
  return (data.articles || []).map((a) =>
    toArticle({
      title: a.title,
      url: a.url,
      source: a.source?.name,
      snippet: a.description,
      publishedAt: a.publishedAt,
      image: a.image,
      provider: "gnews",
    })
  );
}

// --- per-country headlines -------------------------------------------------

export async function apiHeadlines(country) {
  const jobs = [];
  if (env("GNEWS_API_KEY") && country.gnews) {
    jobs.push(
      safe("GNews", async () => {
        const params = new URLSearchParams({
          category: "business", lang: "en", country: country.gnews, max: "10", apikey: env("GNEWS_API_KEY"),
        });
        return gnewsItems(await fetchJson(`https://gnews.io/api/v4/top-headlines?${params}`));
      })
    );
  }
  return Promise.all(jobs);
}

// --- per-stock news --------------------------------------------------------

export async function apiStockNews({ query, gnewsCountry, country }) {
  const jobs = [];

  if (env("GNEWS_API_KEY")) {
    jobs.push(
      safe("GNews", async () => {
        const params = new URLSearchParams({ q: query, lang: "en", max: "10", sortby: "publishedAt", apikey: env("GNEWS_API_KEY") });
        if (gnewsCountry) params.set("country", gnewsCountry);
        return gnewsItems(await fetchJson(`https://gnews.io/api/v4/search?${params}`));
      })
    );
  }

  if (env("MARKETAUX_API_KEY")) {
    jobs.push(
      safe("Marketaux", async () => {
        const params = new URLSearchParams({ search: query, language: "en", limit: "3", api_token: env("MARKETAUX_API_KEY") });
        if (country) params.set("countries", country.toLowerCase());
        const data = await fetchJson(`https://api.marketaux.com/v1/news/all?${params}`);
        return (data.data || []).map((a) =>
          toArticle({
            title: a.title, url: a.url, source: a.source, snippet: a.description || a.snippet,
            publishedAt: a.published_at, image: a.image_url, provider: "marketaux",
          })
        );
      })
    );
  }

  if (env("NEWSDATA_API_KEY")) {
    jobs.push(
      safe("NewsData", async () => {
        const params = new URLSearchParams({ q: query.slice(0, 100), language: "en", apikey: env("NEWSDATA_API_KEY") });
        if (country) params.set("country", country.toLowerCase());
        const data = await fetchJson(`https://newsdata.io/api/1/latest?${params}`);
        return (data.results || []).map((a) =>
          toArticle({
            title: a.title, url: a.link, source: a.source_name || a.source_id, snippet: a.description,
            publishedAt: a.pubDate ? `${a.pubDate.replace(" ", "T")}Z` : null, image: a.image_url, provider: "newsdata",
          })
        );
      })
    );
  }

  return Promise.all(jobs);
}
