import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, Bell, BellRing, ExternalLink, Link2, Star } from "lucide-react";
import { stockPath } from "../api/client";
import { COUNTRY_FLAGS, formatPct, formatPrice } from "../lib/format";
import { showError, showSuccess } from "../lib/toast";
import { useWatchlist } from "../hooks/useStores";
import Sparkline from "./Sparkline";

function HeaderSkeleton() {
  return (
    <div className="card flex flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between">
      <div className="space-y-3">
        <div className="skeleton h-4 w-40" />
        <div className="skeleton h-9 w-72" />
      </div>
      <div className="skeleton h-14 w-56" />
    </div>
  );
}

export default function StockHeader({ data, isLoading }) {
  const watchlist = useWatchlist();
  if (isLoading || !data) return <HeaderSkeleton />;

  const { stock, quote } = data;
  const watching = watchlist.has(stock.symbol);
  const up = (quote?.change ?? 0) >= 0;

  const toggleWatch = async () => {
    const added = await watchlist.toggle(stock);
    if (added === null) return; // the server said no; an error toast is already shown
    if (watchlist.synced) {
      showSuccess(added ? `Following ${stock.shortName}. Its news is now on your home page.` : `Unfollowed ${stock.shortName}`);
    } else {
      showSuccess(added ? `${stock.shortName} added to your watchlist` : `${stock.shortName} removed from your watchlist`);
    }
  };
  const alertsLink = `/auth?mode=signup&next=${encodeURIComponent(stockPath(stock.symbol))}&follow=${encodeURIComponent(stock.symbol)}`;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showSuccess("Link copied");
    } catch {
      showError("Couldn't copy the link");
    }
  };

  return (
    <div className="card animate-fade-up p-5 sm:p-6">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {stock.known ? (
              <>
                <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono font-medium text-slate-200">{stock.ticker}</span>
                <span className="rounded-md bg-white/[0.05] px-2 py-0.5 text-slate-400">{stock.exchange}</span>
                <span aria-label={stock.country}>{COUNTRY_FLAGS[stock.country]}</span>
              </>
            ) : (
              <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-200">
                Not a listed symbol we know · showing news for this name
              </span>
            )}
          </div>
          <h1 className="mt-2 truncate font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">{stock.shortName}</h1>
          {stock.name !== stock.shortName && <p className="mt-1 truncate text-sm text-slate-400">{stock.name}</p>}
        </div>

        {quote ? (
          <div className="flex items-center gap-5">
            <div className="text-left md:text-right">
              <p className="font-display text-3xl font-semibold tabular-nums text-white">{formatPrice(quote.price, quote.currency)}</p>
              {quote.change != null && (
                <p className={`inline-flex items-center gap-0.5 text-sm font-medium tabular-nums ${up ? "text-emerald-400" : "text-rose-400"}`}>
                  {up ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                  {up ? "+" : ""}
                  {formatPrice(quote.change, quote.currency)} ({formatPct(quote.changePercent)})
                </p>
              )}
              <p className="text-[11px] text-slate-500">
                {quote.source}
                {quote.marketTime && ` · ${new Date(quote.marketTime).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`}
              </p>
            </div>
            <div className="flex flex-col items-end">
              <Sparkline points={quote.history} width={150} height={56} interactive currency={quote.currency} />
              <span className="mt-0.5 text-[10px] uppercase tracking-wider text-slate-500">1 month</span>
            </div>
          </div>
        ) : (
          stock.known && <p className="text-sm text-slate-500">Price unavailable right now</p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {watchlist.synced ? (
          <button
            type="button"
            onClick={toggleWatch}
            aria-pressed={watching}
            className={watching ? "icon-btn border-indigo-400/40 bg-indigo-500/15 text-indigo-100" : "icon-btn"}
          >
            {watching ? <BellRing size={15} className="text-indigo-300" /> : <Bell size={15} />}
            {watching ? "Following" : "Follow · get alerts"}
          </button>
        ) : (
          <>
            <button type="button" onClick={toggleWatch} aria-pressed={watching} className="icon-btn">
              <Star size={15} className={`transition ${watching ? "scale-110 fill-amber-400 text-amber-400" : ""}`} />
              {watching ? "In watchlist" : "Add to watchlist"}
            </button>
            <Link to={alertsLink} className="icon-btn group border-indigo-400/30 text-indigo-100 hover:border-indigo-400/60">
              <BellRing size={15} className="origin-top text-indigo-300 group-hover:animate-ring" /> Get alerts
            </Link>
          </>
        )}
        <button type="button" onClick={copyLink} className="icon-btn">
          <Link2 size={15} /> Copy link
        </button>
        {stock.known && (
          <a
            className="icon-btn"
            href={`https://finance.yahoo.com/quote/${encodeURIComponent(stock.symbol)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={14} /> Full chart
          </a>
        )}
      </div>
    </div>
  );
}
