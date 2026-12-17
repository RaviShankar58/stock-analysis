import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import connectDB, { isMongoReady } from "./config/db.js";
import newsRoutes from "./routes/news.js";
import stockRoutes from "./routes/stocks.js";
import authRoutes from "./routes/auth.js";
import meRoutes from "./routes/me.js";
import { authConfigured } from "./services/auth/tokens.js";
import { activeProviders } from "./services/ai/llm.js";
import { enabledApiSources } from "./services/news/apiSources.js";
import { catalogInfo } from "./services/stocks/catalog.js";

const app = express();
const PORT = Number(process.env.PORT || 4000);
const isProd = process.env.NODE_ENV === "production";

// Behind Render/Heroku-style proxies, so rate limits see the real client IP.
app.set("trust proxy", Number(process.env.TRUST_PROXY ?? 1));

app.use(helmet());

// FRONTEND_URL can be a comma-separated list. In development any localhost port is allowed.
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);
app.use(
  cors({
    origin(origin, callback) {
      const ok =
        !origin ||
        allowedOrigins.includes(origin) ||
        (!isProd && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin));
      callback(null, ok);
    },
  })
);

app.use(express.json({ limit: "100kb" }));

app.use(
  "/api",
  rateLimit({
    windowMs: 60 * 1000,
    limit: Number(process.env.API_RATE_LIMIT_PER_MIN || 150),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests. Please slow down." },
  })
);

// GET /api/health -> what is configured (never returns keys)
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    mongo: isMongoReady() ? "connected" : "not connected (in-memory cache)",
    accounts: isMongoReady() && authConfigured(),
    ai: activeProviders().map(({ id, label, model }) => ({ id, label, model })),
    newsApis: enabledApiSources(),
    quotes: (process.env.QUOTES_ENABLED || "true").toLowerCase() !== "false",
    catalog: catalogInfo,
  });
});

app.use("/api/news", newsRoutes);
app.use("/api/stocks", stockRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/me", meRoutes);

app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

// Express 5 forwards async errors here. Never leak internals to the client.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid request body." });
  console.error(`[error] ${req.method} ${req.originalUrl}:`, err);
  res.status(err.status && err.status < 500 ? err.status : 500).json({ error: "Something went wrong. Please try again." });
});

await connectDB();
app.listen(PORT, () => {
  const ai = activeProviders().map((p) => p.id);
  console.log(`API running on http://localhost:${PORT}`);
  console.log(`AI providers: ${ai.length ? ai.join(" -> ") : "none (keyword fallback only)"}`);
  if (!authConfigured()) console.warn("JWT_SECRET is missing or shorter than 32 characters: sign-up and login are off.");
  else if (!isMongoReady()) console.warn("MongoDB is not connected: sign-up and login are off.");
});
