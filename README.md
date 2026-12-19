# 📈 Stock News & AI Analysis

Search any NSE or US stock and get the latest news from many sources, plus an AI read on the **bull vs bear case**, with every point linked to the article it came from. Reading needs no account; sign up (free) to follow stocks.

---

## 🌐 Live Demo
https://stock-analysis-frontend-3p33.onrender.com

Hosted on Render's free tier, which sleeps when idle: the first visit after a quiet spell can take about a minute to load.

---

## ✨ Features

- **Search, no login needed**: instant autocomplete over ~2,700 NSE stocks plus popular US/global names. Typing "zomato" finds ETERNAL, "sbi" finds SBIN.
- **Recent searches and a watchlist** saved in your browser (localStorage). No account needed.
- **Optional account**: one login/sign-up page; follow up to 20 stocks and get a "News for your stocks" feed on the home page (Telegram alerts planned).
- **Market headlines** for Global (default) and India. More countries (US, UK, Japan, China, Hong Kong, Singapore, Germany, Australia, Canada, UAE) can be switched on with `HEADLINE_COUNTRIES`.
- **Stock page**
  - Price, day change and a 1-month sparkline (best effort, from Yahoo Finance)
  - News merged from many sources, de-duplicated ("+2 more sources")
  - **AI take** (on demand, via **Get AI insights**, so free-tier tokens are only spent when you ask): sentiment gauge, warning level (low / moderate / elevated / high), bull case, bear case, red flags with severity, key events and what to watch next
  - Every point cites its articles: hover a `[3]` chip to preview, click it to jump to the article
  - Filter news by positive / negative / neutral; off-topic articles are hidden
- **Works with zero API keys**: free RSS sources, and a keyword-based "quick take" when no AI key is set.
- **Not investment advice**: the AI lists trade-offs, never buy/sell calls.

---

## 🛠️ Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS, React Router, TanStack Query, lucide-react
- **Backend:** Node.js (ESM), Express 5, rss-parser, helmet, express-rate-limit
- **Database:** MongoDB via Mongoose (optional: caches news/analysis and counts "trending"; without it an in-memory cache is used)
- **AI:** any OpenAI-compatible API, tried in order with fallbacks (Groq → OpenRouter → Gemini → custom). It runs only when you click **Get AI insights**

---

## 🧭 How it works

```
React app ──► Express API ──► cache (memory, + MongoDB if MONGO_URI is set)
                  │
                  ├─ News: RSS feeds + Google News search (+ GNews / Marketaux / NewsData if keys set)
                  │        → merge → de-duplicate → sort
                  ├─ Stocks: bundled NSE symbol list + curated US list; prices from Yahoo (best effort)
                  └─ AI: newest 15 headlines → one LLM call → validated JSON
                         (provider chain; keyword scan if every provider fails)
```

No scraping, no cron job: everything is fetched on demand and cached (headlines and stock news 15 min, AI analysis 3 h). An open home page re-checks the free RSS headlines every 3 h; the AI never runs on its own.

---

## 🚀 Getting started

Requires Node.js 20+.

```bash
git clone https://github.com/RaviShankar58/stock-analysis.git
cd stock-analysis

# backend
cd backend
cp .env.example .env      # optional: add AI / news keys
npm install
npm run dev               # http://localhost:4000

# frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev               # http://localhost:5173
```

Check what's configured at `http://localhost:4000/api/health`.

---

## 🔧 Environment variables

**Frontend (`frontend/.env`)**

```bash
VITE_API_URL=http://localhost:4000
```

**Backend (`backend/.env`)**: see [`backend/.env.example`](backend/.env.example) for the full list. Everything is optional.

| Variable | What for |
|---|---|
| `PORT` | API port (default 4000) |
| `FRONTEND_URL` | Allowed origin(s) for CORS, comma-separated (any localhost port is allowed in dev) |
| `MONGO_URI` | Accounts, plus the cache and trending counts |
| `JWT_SECRET` | Signs login tokens (32+ characters). Accounts are off without it and `MONGO_URI` |
| `HEADLINE_COUNTRIES` | Home-page tabs, default `global,in` |
| `LLM_ORDER` | Provider order, default `groq,openrouter,gemini,custom` |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Google AI Studio (default model `gemini-flash-latest`) |
| `GROQ_API_KEY` / `GROQ_MODEL` | Groq (default `openai/gpt-oss-120b`) |
| `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` | OpenRouter (default `openrouter/free`, which picks any free model) |
| `LLM_CUSTOM_BASE_URL` / `LLM_CUSTOM_API_KEY` / `LLM_CUSTOM_MODEL` | Any other OpenAI-compatible endpoint (a local Ollama, Mistral, …) |
| `GNEWS_API_KEY`, `MARKETAUX_API_KEY`, `NEWSDATA_API_KEY` | Extra news APIs (free tiers) |
| `QUOTES_ENABLED` | Set `false` to turn off Yahoo prices |

### Free AI providers

Free tiers change often, so model names live in `.env`. Add 2–3 keys and the API falls back automatically when one is rate-limited or down.

| Provider | Get a key | Notes |
|---|---|---|
| Groq | https://console.groq.com/keys | Very fast; free tier with per-model daily limits |
| OpenRouter | https://openrouter.ai/keys | `:free` models, about 50 requests/day without credits |
| Google Gemini | https://aistudio.google.com/apikey | Free tier with per-model daily limits |

---

## ☁️ Deploying (Render, free tier)

Your local `.env` files are git-ignored and never uploaded: production values go in each Render service's **Environment** tab.

**Backend: Web Service**

| Setting | Value |
|---|---|
| Root Directory | `backend` |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Environment | `NODE_ENV=production`, `FRONTEND_URL=<your frontend URL>` (no trailing `/`), `MONGO_URI`, `JWT_SECRET` (a new random value, not your local one), your AI keys and `LLM_ORDER`. Don't set `PORT`: Render sets it. |

**Frontend: Static Site**

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |
| Environment | `VITE_API_URL=<your backend URL>`. It is built into the bundle, so redeploy after changing it. |
| Redirects/Rewrites | Source `/*`, Destination `/index.html`, Action **Rewrite** (so links like `/stock/RELIANCE` survive a refresh) |

Then:
- MongoDB Atlas → Network Access must allow `0.0.0.0/0`, since free Render services have no fixed IP.
- Pushing to `main` redeploys both services. Check `<your backend URL>/api/health` afterwards: it should show `"mongo":"connected"` and your AI providers.

---

## 📰 News sources

| Region | Sources (no key needed) |
|---|---|
| India | Google News (IN edition), Economic Times, Mint, BusinessLine, Business Standard, NDTV Profit, CNBC-TV18 |
| Global / US / UK / Asia | Google News (per country), CNBC, BBC, MarketWatch, Nikkei Asia, SCMP |

Add or remove feeds in [`backend/config/markets.js`](backend/config/markets.js). Moneycontrol, The Guardian and Japan Times block automated readers, so they aren't used.

Refresh the NSE symbol list with `npm run update:symbols` (in `backend/`).

---

## 🔌 API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Status and configured providers (no secrets) |
| GET | `/api/news/countries` | Countries for the headline tabs |
| GET | `/api/news/headlines?country=global` | Business headlines for a country |
| GET | `/api/stocks/search?q=reli` | Autocomplete |
| GET | `/api/stocks/popular` | Popular Indian and US stocks |
| GET | `/api/stocks/trending` | Most-viewed stocks in the last 7 days |
| GET | `/api/stocks/:symbol` | Stock info and price (`RELIANCE.NS`, `AAPL`, or a company name) |
| GET | `/api/stocks/:symbol/news` | News for one stock |
| GET | `/api/stocks/:symbol/analysis` | AI trade-off analysis: uses AI tokens (`?refresh=1` regenerates; `?cached=1` returns a saved one without calling the AI) |
| POST | `/api/auth/signup` | Create an account `{name, email, phone?, password}` |
| POST | `/api/auth/login` | Log in `{email, password}` → `{token, user}` |
| GET | `/api/auth/me` | Current user (Bearer token) |
| GET | `/api/me/stocks` | Followed stocks |
| PUT / DELETE | `/api/me/stocks/:symbol` | Follow / unfollow a stock |
| POST | `/api/me/stocks/import` | Merge a browser watchlist into the account |
| GET | `/api/me/feed` | News for all followed stocks |

---

## 📁 Project structure

```
backend/
  server.js               app setup, security, rate limits
  config/markets.js       countries and news feeds
  data/                   NSE symbol list, popular stocks and aliases
  lib/                    fetch helpers, cache
  services/news/          RSS + API sources, merge/de-duplicate
  services/stocks/        search, prices, trending
  services/ai/            LLM provider chain, stock analysis prompt + validation
  services/auth/          password rules, login tokens (JWT)
  models/                 Account, CacheEntry, SearchStat (MongoDB)
  middleware/auth.js      requireAuth
  routes/                 news, stocks, auth, me (followed stocks + feed)
frontend/src/
  pages/                  Home, StockPage, AuthPage (login/sign-up slider)
  components/             SearchBar, HeadlineFeed, AnalysisPanel, StockNewsFeed, …
  hooks/, lib/, api/
```

---

## 🤝 Contributing

Contributions are welcome. Please open an issue or a pull request.

---

## ⚠️ Disclaimer

AI summaries can be wrong. Nothing in this app is investment advice.

---

## 📄 License

This project is licensed under the MIT License.
