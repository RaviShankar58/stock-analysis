import jwt from "jsonwebtoken";

const secret = () => process.env.JWT_SECRET || "";

/** Accounts need a real secret: at least 32 characters. */
export const authConfigured = () => secret().length >= 32;

export function signToken(account) {
  return jwt.sign({ sub: account._id.toString() }, secret(), {
    algorithm: "HS256",
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

/** Returns the account id, or null when the token is missing, expired or forged. */
export function verifyToken(token) {
  try {
    const payload = jwt.verify(token, secret(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}
