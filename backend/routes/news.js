import express from "express";
import { COUNTRIES, DEFAULT_COUNTRY } from "../config/markets.js";
import { getHeadlines } from "../services/news/index.js";

const router = express.Router();

// GET /api/news/countries -> tabs for the home page
router.get("/countries", (req, res) => {
  res.json({
    default: DEFAULT_COUNTRY,
    countries: COUNTRIES.map(({ code, name, flag }) => ({ code, name, flag })),
  });
});

// GET /api/news/headlines?country=global|in|us|...
router.get("/headlines", async (req, res) => {
  res.set("Cache-Control", "public, max-age=120");
  res.json(await getHeadlines(req.query.country));
});

export default router;
