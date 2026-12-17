import mongoose from "mongoose";

// How often each stock page was opened; powers "Trending searches" on the home page.
const searchStatSchema = new mongoose.Schema(
  {
    symbol: { type: String, required: true, unique: true },
    name: { type: String },
    exchange: { type: String },
    count: { type: Number, default: 0 },
    lastViewedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

searchStatSchema.index({ lastViewedAt: -1, count: -1 });

export const SearchStat = mongoose.model("SearchStat", searchStatSchema);
