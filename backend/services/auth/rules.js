// Input rules for signup/login. The frontend has the same rules in
// src/lib/authRules.js (for instant feedback); these are the ones that count.

export const PASSWORD_RULES = [
  { id: "length", label: "8 to 64 characters", test: (p) => p.length >= 8 && p.length <= 64 },
  { id: "lower", label: "A lowercase letter", test: (p) => /[a-z]/.test(p) },
  { id: "upper", label: "An uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { id: "number", label: "A number", test: (p) => /\d/.test(p) },
  { id: "symbol", label: "A symbol (!@#$…)", test: (p) => /[^A-Za-z0-9\s]/.test(p) },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const cleanName = (name) => String(name ?? "").replace(/\s+/g, " ").trim();
export const cleanEmail = (email) => String(email ?? "").trim().toLowerCase();

/** "+91 98765-43210" -> "+919876543210". Returns "" for empty input, null if invalid. */
export function normalizePhone(phone) {
  const raw = String(phone ?? "").trim();
  if (!raw) return "";
  const compact = raw.replace(/[\s().-]/g, "");
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null;
}

/** Returns { values, fields } where fields maps a field name to its error message. */
export function validateSignup(body = {}) {
  const fields = {};
  const name = cleanName(body.name);
  const email = cleanEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  const phone = normalizePhone(body.phone);

  if (name.length < 2 || name.length > 50 || !/\p{L}/u.test(name)) fields.name = "Enter your name (2 to 50 characters).";
  if (!EMAIL_RE.test(email) || email.length > 254) fields.email = "Enter a valid email address.";
  if (phone === null) fields.phone = "Use international format with country code, e.g. +91 98765 43210.";
  const missing = PASSWORD_RULES.filter((r) => !r.test(password));
  if (missing.length) fields.password = `Password needs: ${missing.map((r) => r.label.toLowerCase()).join(", ")}.`;

  return { values: { name, email, phone, password }, fields };
}

export function validateLogin(body = {}) {
  const fields = {};
  const email = cleanEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (!EMAIL_RE.test(email)) fields.email = "Enter a valid email address.";
  if (!password) fields.password = "Enter your password.";
  return { values: { email, password }, fields };
}
