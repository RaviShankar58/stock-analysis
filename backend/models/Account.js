import mongoose from "mongoose";

// A signed-up user. Lives in the "accounts" collection, separate from the
// legacy "users" collection (old app, unique username index; see prd.md §11).

export const MAX_FOLLOWED = 20;

const followedStockSchema = new mongoose.Schema(
  {
    symbol: { type: String, required: true },
    name: { type: String },
    exchange: { type: String },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const accountSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String }, // E.164 (+919876543210), optional: for Telegram alerts later
    passwordHash: { type: String, required: true, select: false },
    followedStocks: { type: [followedStockSchema], default: [] },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

/** What the API sends to the browser (never the password hash). */
accountSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    phone: this.phone || null,
    followedStocks: (this.followedStocks || []).map(publicFollowed),
    createdAt: this.createdAt,
  };
};

export function publicFollowed(f) {
  return { symbol: f.symbol, name: f.name || f.symbol, exchange: f.exchange || null, addedAt: f.addedAt };
}

export const Account = mongoose.model("Account", accountSchema, "accounts");
