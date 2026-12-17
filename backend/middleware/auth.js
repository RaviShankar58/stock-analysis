import mongoose from "mongoose";
import { isMongoReady } from "../config/db.js";
import { Account } from "../models/Account.js";
import { authConfigured, verifyToken } from "../services/auth/tokens.js";

/** Accounts need MongoDB and JWT_SECRET. Without them, answer 503 instead of crashing. */
export function accountsAvailable(req, res, next) {
  if (isMongoReady() && authConfigured()) return next();
  res.status(503).json({ error: "Accounts are unavailable right now. Please try again later." });
}

/** Requires "Authorization: Bearer <token>"; sets req.account (a Mongoose document). */
export async function requireAuth(req, res, next) {
  const [scheme, token] = String(req.headers.authorization || "").split(" ");
  const id = scheme === "Bearer" && token ? verifyToken(token) : null;
  const account = id && mongoose.isValidObjectId(id) ? await Account.findById(id) : null;
  if (!account) return res.status(401).json({ error: "Please log in again." });
  req.account = account;
  next();
}
