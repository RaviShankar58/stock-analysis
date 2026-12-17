import API from "./axios";

const enc = encodeURIComponent;
const get = (url, config) => API.get(url, config).then((r) => r.data);
const send = (method, url, data, config) => API.request({ method, url, data, ...config }).then((r) => r.data);
const bearer = (token) => (token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);

export const api = {
  countries: () => get("/api/news/countries"),
  headlines: (country) => get("/api/news/headlines", { params: { country } }),
  search: (q) => get("/api/stocks/search", { params: { q } }).then((d) => d.results),
  popular: () => get("/api/stocks/popular"),
  trending: () => get("/api/stocks/trending").then((d) => d.results),
  stock: (symbol, { track = true } = {}) =>
    get(`/api/stocks/${enc(symbol)}`, { params: track ? {} : { track: 0 } }),
  stockNews: (symbol, { refresh = false } = {}) =>
    get(`/api/stocks/${enc(symbol)}/news`, { params: refresh ? { refresh: 1 } : {} }),
  // Free: returns a saved analysis, or { notGenerated: true }. Never calls the AI.
  cachedAnalysis: (symbol) => get(`/api/stocks/${enc(symbol)}/analysis`, { params: { cached: 1 } }),
  // Uses AI tokens: only call from a button. Providers can be slow (and fall back), so allow more time.
  analysis: (symbol, { refresh = false } = {}) =>
    get(`/api/stocks/${enc(symbol)}/analysis`, { params: refresh ? { refresh: 1 } : {}, timeout: 120000 }),

  // accounts
  signup: (body) => send("post", "/api/auth/signup", body),
  login: (body) => send("post", "/api/auth/login", body),
  me: () => get("/api/auth/me"),
  follow: (symbol) => send("put", `/api/me/stocks/${enc(symbol)}`).then((d) => d.stocks),
  unfollow: (symbol) => send("delete", `/api/me/stocks/${enc(symbol)}`).then((d) => d.stocks),
  // token is passed explicitly because this runs right after login, before the session is saved
  importStocks: (stocks, token) =>
    send("post", "/api/me/stocks/import", { stocks: stocks.map((s) => ({ symbol: s.symbol })) }, bearer(token)).then((d) => d.stocks),
  myFeed: () => get("/api/me/feed", { timeout: 60000 }),
};

export function errorMessage(err) {
  if (err?.response?.data?.error) return err.response.data.error;
  if (err?.code === "ECONNABORTED") return "The server took too long to respond.";
  if (err?.code === "ERR_NETWORK") return "Can't reach the server. Is the backend running?";
  return err?.message || "Something went wrong.";
}

export const stockPath = (symbol) => `/stock/${enc(symbol)}`;
