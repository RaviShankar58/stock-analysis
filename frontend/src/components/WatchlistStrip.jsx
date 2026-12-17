import { Link } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { Star, X } from "lucide-react";
import { api, stockPath } from "../api/client";
import { formatPct, formatPrice } from "../lib/format";
import { useWatchlist } from "../hooks/useStores";
import Sparkline from "./Sparkline";

export default function WatchlistStrip() {
  const { items, remove, synced } = useWatchlist();
  const quotes = useQueries({
    queries: items.map((w) => ({
      queryKey: ["stock", w.symbol, "watchlist"],
      queryFn: () => api.stock(w.symbol, { track: false }),
      staleTime: 2 * 60_000,
    })),
  });

  if (!items.length) return null;

  return (
    <section className="mx-auto max-w-6xl px-4">
      <div className="mb-3 flex items-baseline gap-2">
        <h2 className="section-title flex items-center gap-2">
          <Star size={17} className="fill-amber-400 text-amber-400" /> {synced ? "Stocks you follow" : "Your watchlist"}
        </h2>
        <span className="text-xs text-slate-500">{synced ? "synced to your account" : "saved in this browser"}</span>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
        {items.map((w, i) => {
          const quote = quotes[i]?.data?.quote;
          const up = (quote?.change ?? 0) >= 0;
          return (
            <div key={w.symbol} className="group relative shrink-0">
              <Link
                to={stockPath(w.symbol)}
                className="card flex w-56 flex-col gap-2 p-4 transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.05]"
              >
                <div className="min-w-0 pr-5">
                  <p className="truncate font-medium text-slate-100">{w.name}</p>
                  <p className="truncate text-xs text-slate-500">{w.symbol}</p>
                </div>
                {quotes[i]?.isLoading ? (
                  <div className="skeleton h-10" />
                ) : quote ? (
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="font-display text-lg font-semibold tabular-nums text-white">{formatPrice(quote.price, quote.currency)}</p>
                      <p className={`text-xs font-medium tabular-nums ${up ? "text-emerald-400" : "text-rose-400"}`}>{formatPct(quote.changePercent)}</p>
                    </div>
                    <Sparkline points={quote.history} width={80} height={32} />
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Open for latest news</p>
                )}
              </Link>
              <button
                type="button"
                aria-label={synced ? `Unfollow ${w.name}` : `Remove ${w.name} from watchlist`}
                onClick={() => remove(w.symbol)}
                className="absolute right-2 top-2 rounded-md p-1 text-slate-500 opacity-0 transition hover:bg-white/10 hover:text-white focus:opacity-100 group-hover:opacity-100"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
