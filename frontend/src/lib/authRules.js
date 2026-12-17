// Same rules as backend/services/auth/rules.js, for instant feedback in the forms.
// The server checks again; keep the two files in step.

export const PASSWORD_RULES = [
  { id: "length", label: "8 to 64 characters", test: (p) => p.length >= 8 && p.length <= 64 },
  { id: "lower", label: "A lowercase letter", test: (p) => /[a-z]/.test(p) },
  { id: "upper", label: "An uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { id: "number", label: "A number", test: (p) => /\d/.test(p) },
  { id: "symbol", label: "A symbol (!@#$…)", test: (p) => /[^A-Za-z0-9\s]/.test(p) },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizePhone(phone) {
  const raw = String(phone ?? "").trim();
  if (!raw) return "";
  const compact = raw.replace(/[\s().-]/g, "");
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null;
}

export function validateSignup({ name = "", email = "", phone = "", password = "" }) {
  const errors = {};
  const cleanName = name.replace(/\s+/g, " ").trim();
  if (cleanName.length < 2 || cleanName.length > 50 || !/\p{L}/u.test(cleanName)) errors.name = "Enter your name (2 to 50 characters).";
  if (!EMAIL_RE.test(email.trim())) errors.email = "Enter a valid email address.";
  if (normalizePhone(phone) === null) errors.phone = "Use international format with country code, e.g. +91 98765 43210.";
  if (PASSWORD_RULES.some((r) => !r.test(password))) errors.password = "Your password doesn't meet all the rules below yet.";
  return errors;
}

export function validateLogin({ email = "", password = "" }) {
  const errors = {};
  if (!EMAIL_RE.test(email.trim())) errors.email = "Enter a valid email address.";
  if (!password) errors.password = "Enter your password.";
  return errors;
}

export const firstName = (name = "") => name.trim().split(/\s+/)[0] || "there";
export const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("") || "?";

/** Field errors from the server ({ fields }) go under inputs; anything else becomes one message. */
export function readServerError(err, errorMessage) {
  const data = err?.response?.data;
  return { fields: data?.fields || {}, message: data?.fields ? "" : errorMessage(err) };
}

/** Only same-site paths, so a crafted ?next= can't send people to another site. */
export const safeNext = (value) =>
  typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/auth") ? value : "/";
