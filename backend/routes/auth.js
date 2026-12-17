import express from "express";
import bcrypt from "bcrypt";
import rateLimit from "express-rate-limit";
import { Account } from "../models/Account.js";
import { accountsAvailable, requireAuth } from "../middleware/auth.js";
import { validateLogin, validateSignup } from "../services/auth/rules.js";
import { signToken } from "../services/auth/tokens.js";

const router = express.Router();
const BCRYPT_COST = 12;
// Compared against when the email is unknown, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_COST);

const limiter = (opts) =>
  rateLimit({ standardHeaders: "draft-8", legacyHeaders: false, ...opts });

// Only failed logins count, so a user who logs in often is never locked out.
const loginLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { error: "Too many failed attempts. Please wait 15 minutes and try again." },
});
const signupLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  message: { error: "Too many sign-ups from this network. Please try again later." },
});

const session = (account) => ({ token: signToken(account), user: account.toPublic() });

// POST /api/auth/signup  { name, email, phone?, password }
router.post("/signup", accountsAvailable, signupLimiter, async (req, res) => {
  const { values, fields } = validateSignup(req.body);
  if (Object.keys(fields).length) {
    return res.status(400).json({ error: "Please fix the highlighted fields.", fields });
  }
  try {
    const account = await Account.create({
      name: values.name,
      email: values.email,
      ...(values.phone ? { phone: values.phone } : {}),
      passwordHash: await bcrypt.hash(values.password, BCRYPT_COST),
      lastLoginAt: new Date(),
    });
    res.status(201).json(session(account));
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        error: "An account with this email already exists.",
        fields: { email: "This email is already registered. Try logging in instead." },
      });
    }
    throw err;
  }
});

// POST /api/auth/login  { email, password }
router.post("/login", accountsAvailable, loginLimiter, async (req, res) => {
  const { values, fields } = validateLogin(req.body);
  if (Object.keys(fields).length) {
    return res.status(400).json({ error: "Please fix the highlighted fields.", fields });
  }
  const account = await Account.findOne({ email: values.email }).select("+passwordHash");
  const ok = await bcrypt.compare(values.password, account?.passwordHash || DUMMY_HASH);
  if (!account || !ok) {
    // Same message either way: don't reveal whether the email has an account.
    return res.status(401).json({ error: "Invalid email or password." });
  }
  account.lastLoginAt = new Date();
  await account.save();
  res.json(session(account));
});

// GET /api/auth/me
router.get("/me", accountsAvailable, requireAuth, (req, res) => {
  res.json({ user: req.account.toPublic() });
});

export default router;
