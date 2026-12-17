// Where news comes from. Edit this file to add/remove feeds or countries.
// All feeds below were checked on 2026-12-15. Moneycontrol, The Guardian and
// Japan Times block automated readers (HTTP 403), so they are not listed.

const lang = (hl) => hl.split("-")[0];

// Google News "Business" section for one country edition.
export const googleNewsTopic = (hl, gl) => ({
  name: "Google News",
  provider: "google-news",
  url: `https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=${hl}&gl=${gl}&ceid=${gl}:${lang(hl)}`,
});

// Google News search. Supports quotes, OR, parentheses and `when:7d`.
export const googleNewsSearch = (query, { hl = "en-US", gl = "US" } = {}) => ({
  name: "Google News",
  provider: "google-news",
  url: `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}&gl=${gl}&ceid=${gl}:${lang(hl)}`,
});

export const FEEDS = {
  etMarkets: { name: "Economic Times", url: "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms" },
  etStocks: { name: "Economic Times", url: "https://economictimes.indiatimes.com/markets/stocks/rssfeeds/2146842.cms" },
  mintMarkets: { name: "Mint", url: "https://www.livemint.com/rss/markets" },
  mintCompanies: { name: "Mint", url: "https://www.livemint.com/rss/companies" },
  businessLine: { name: "BusinessLine", url: "https://www.thehindubusinessline.com/markets/feeder/default.rss" },
  businessStandard: { name: "Business Standard", url: "https://www.business-standard.com/rss/markets-106.rss" },
  // NDTV Profit's feed also carries entertainment/tech: keep business sections only
  ndtvProfit: {
    name: "NDTV Profit",
    url: "https://feeds.feedburner.com/ndtvprofit-latest",
    include: /ndtvprofit\.com\/(markets|business|economy|earnings|ipos?|research|budget)\//i,
  },
  cnbcTv18: { name: "CNBC-TV18", url: "https://www.cnbctv18.com/commonfeeds/v1/cne/rss/market.xml" },
  bbcBusiness: { name: "BBC", url: "https://feeds.bbci.co.uk/news/business/rss.xml" },
  cnbcWorld: { name: "CNBC", url: "https://www.cnbc.com/id/100727362/device/rss/rss.html" },
  cnbcFinance: { name: "CNBC", url: "https://www.cnbc.com/id/10001147/device/rss/rss.html" },
  cnbcEconomy: { name: "CNBC", url: "https://www.cnbc.com/id/20910258/device/rss/rss.html" },
  // mw_topstories is mostly personal finance; mw_marketpulse / mw_realtimeheadlines are stale
  marketWatch: { name: "MarketWatch", url: "https://feeds.content.dowjones.io/public/rss/mw_bulletins" },
  nikkeiAsia: { name: "Nikkei Asia", url: "https://asia.nikkei.com/rss/feed/nar" },
  scmpBusiness: { name: "SCMP", url: "https://www.scmp.com/rss/92/feed" },
};

// Home-page headline tabs. `gnews` is the country code for the optional GNews API.
// Only the tabs in HEADLINE_COUNTRIES are served (default: Global + India, to keep
// fetches low). The rest stay defined so they can be switched back on from .env.
const ALL_COUNTRIES = [
  {
    code: "global", name: "Global", flag: "🌐", gnews: null,
    feeds: [
      FEEDS.cnbcWorld, FEEDS.cnbcEconomy, FEEDS.bbcBusiness, FEEDS.nikkeiAsia,
      googleNewsSearch('("global markets" OR "world stocks" OR "Wall Street" OR "oil prices") when:1d'),
    ],
  },
  {
    code: "in", name: "India", flag: "🇮🇳", gnews: "in",
    feeds: [
      googleNewsTopic("en-IN", "IN"), FEEDS.etMarkets, FEEDS.mintMarkets, FEEDS.businessLine,
      FEEDS.businessStandard, FEEDS.ndtvProfit, FEEDS.cnbcTv18,
    ],
  },
  { code: "us", name: "United States", flag: "🇺🇸", gnews: "us", feeds: [googleNewsTopic("en-US", "US"), FEEDS.cnbcFinance, FEEDS.cnbcEconomy, FEEDS.marketWatch] },
  { code: "gb", name: "United Kingdom", flag: "🇬🇧", gnews: "gb", feeds: [googleNewsTopic("en-GB", "GB"), FEEDS.bbcBusiness] },
  { code: "jp", name: "Japan", flag: "🇯🇵", gnews: "jp", feeds: [googleNewsSearch("(Japan stocks OR Nikkei OR Bank of Japan OR yen) when:2d"), FEEDS.nikkeiAsia] },
  { code: "cn", name: "China", flag: "🇨🇳", gnews: "cn", feeds: [googleNewsSearch("(China stocks OR Shanghai Composite OR Chinese economy OR yuan) when:2d"), FEEDS.scmpBusiness] },
  { code: "hk", name: "Hong Kong", flag: "🇭🇰", gnews: "hk", feeds: [googleNewsSearch("(Hang Seng OR Hong Kong stocks OR HKEX) when:2d"), FEEDS.scmpBusiness] },
  { code: "sg", name: "Singapore", flag: "🇸🇬", gnews: "sg", feeds: [googleNewsTopic("en-SG", "SG")] },
  { code: "de", name: "Germany", flag: "🇩🇪", gnews: "de", feeds: [googleNewsSearch("(DAX OR German stocks OR German economy OR Bundesbank) when:2d")] },
  { code: "au", name: "Australia", flag: "🇦🇺", gnews: "au", feeds: [googleNewsTopic("en-AU", "AU")] },
  { code: "ca", name: "Canada", flag: "🇨🇦", gnews: "ca", feeds: [googleNewsTopic("en-CA", "CA")] },
  { code: "ae", name: "UAE", flag: "🇦🇪", gnews: "ae", feeds: [googleNewsTopic("en-AE", "AE")] },
];

const ENABLED_CODES = (process.env.HEADLINE_COUNTRIES || "global,in").toLowerCase().split(",").map((s) => s.trim());
export const COUNTRIES = ALL_COUNTRIES.filter((c) => ENABLED_CODES.includes(c.code));
if (!COUNTRIES.length) COUNTRIES.push(ALL_COUNTRIES[0]);

export const DEFAULT_COUNTRY = COUNTRIES[0].code;

export function getCountry(code) {
  const c = String(code || DEFAULT_COUNTRY).toLowerCase();
  return COUNTRIES.find((x) => x.code === c) || COUNTRIES[0];
}

// For stock news: which Google News edition and which publisher feeds to scan.
export function stockNewsConfig(country) {
  switch (String(country || "").toUpperCase()) {
    case "IN":
      return {
        edition: { hl: "en-IN", gl: "IN" },
        gnewsCountry: "in",
        feeds: [
          FEEDS.etStocks, FEEDS.etMarkets, FEEDS.mintMarkets, FEEDS.mintCompanies,
          FEEDS.businessLine, FEEDS.businessStandard, FEEDS.ndtvProfit, FEEDS.cnbcTv18,
        ],
      };
    case "US":
      return { edition: { hl: "en-US", gl: "US" }, gnewsCountry: "us", feeds: [FEEDS.cnbcFinance, FEEDS.cnbcEconomy, FEEDS.marketWatch] };
    default:
      return { edition: { hl: "en-US", gl: "US" }, gnewsCountry: null, feeds: [] };
  }
}
