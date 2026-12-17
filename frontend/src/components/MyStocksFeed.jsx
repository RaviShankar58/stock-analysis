import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, BellRing, RefreshCw, Search } from "lucide-react";
import { api, errorMessage, stockPath } from "../api/client";
import { useAuth } from "../hooks/useAuth";
import { useNow } from "../hooks/useNow";
import { timeAgo } from "../lib/format";
import { feedSeenStore } from "../lib/storage";
import SourceAvatar from "./SourceAvatar";
import { CardSkeleton, ErrorState } from "./States";

const PAGE = 9;
const SUGGESTED = [
  { symbol: "RELIANCE.NS", name: "Reliance" },
  { symbol: "TCS.NS", name: "TCS" },
  { symbol: "HDFCBANK.NS", name: "HDFC Bank" },
  { symbol: "AAPL", name: "Apple" },
];

function FeedCard({ article, now, isNew, delay }) {
  return (
    <article
      style={{ animationDelay: `${delay}ms` }}
      className="card group relative flex animate-fade-up flex-col gap-2 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.05]"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {article.stocks.map((s) => (
          <Link
            key={s.symbol}
            to={stockPath(s.symbol)}
            className="relative z-10 rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[11px] font-medium text-indigo-200 ring-1 ring-inset ring-indigo-400/25 transition hover:bg-indigo-500/30"
          >
            {s.name}
          </Link>
        ))}
        {isNew && (
          <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
            New
          </span>
        )}
      </div>
      <a href={article.url} target="_blank" rel="noopener noreferrer" className="after:absolute after:inset-0">
        <h3 className="line-clamp-3 font-display text-[15px] font-semibold leading-snug text-slate-100 transition group-hover:text-white">
          {article.title}
        </h3>
      </a>
      {article.snippet && <p className="line-clamp-2 text-sm text-slate-400">{article.snippet}</p>}
      <div className="mt-auto flex items-center gap-2 pt-1 text-xs text-slate-400">
        <SourceAvatar name={article.source} />
        <span className="truncate">{article.source}</span>
        {article.publishedAt && (
          <>
            <span aria-hidden="true">·</span>
            <time dateTime={article.publishedAt} className="shrink-0">{timeAgo(article.publishedAt, now)}</time>
          </>
        )}
        <ArrowUpRight size={15} className="ml-auto shrink-0 opacity-0 transition group-hover:opacity-100" />
      </div>
    </article>
  );
}

/** Home page: news for the stocks the logged-in user follows. RSS only, so it costs no AI tokens. */
export default function MyStocksFeed() {
  const { isLoggedIn, user } = useAuth();
  const now = useNow();
  const followed = useMemo(() => user?.followedStocks || [], [user]);
  const symbolsKey = followed.map((f) => f.symbol).sort().join(",");

  const q = useQuery({
    queryKey: ["myFeed", user?.id, symbolsKey],
    queryFn: api.myFeed,
    enabled: isLoggedIn && followed.length > 0,
    staleTime: 15 * 60_000, // no auto-refresh: the Refresh button is there when you want it
  });

  // "New" = published since your last visit to this section (first visit: nothing is "new")
  const seenMap = useSyncExternalStore(feedSeenStore.subscribe, feedSeenStore.getSnapshot);
  const [lastSeen] = useState(() => (user ? seenMap[user.id] : null));
  useEffect(() => {
    if (!q.data || !user) return;
    feedSeenStore.set((m) => ({ ...m, [user.id]: new Date().toISOString() }));
  }, [q.data, user]);

  const [filter, setFilter] = useState(null);
  const [limit, setLimit] = useState(PAGE);
  const items = useMemo(() => {
    const all = q.data?.items || [];
    return filter ? all.filter((a) => a.stocks.some((s) => s.symbol === filter)) : all;
  }, [q.data, filter]);
  const isNew = (a) => Boolean(lastSeen && a.publishedAt && new Date(a.publishedAt) > new Date(lastSeen));
  const newCount = (q.data?.items || []).filter(isNew).length;

  if (!isLoggedIn) return null;

  return (
    <section id="your-stocks" className="mx-auto mt-10 max-w-6xl scroll-mt-24 px-4">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="section-title flex items-center gap-2">
            <BellRing size={18} className="text-fuchsia-300" /> News for your stocks
            {newCount > 0 && (
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-300">{newCount} new</span>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {followed.length ? `Latest from the ${followed.length} stock${followed.length > 1 ? "s" : ""} you follow` : "Follow stocks to fill this feed"}
            {q.data?.fetchedAt && <> · updated {timeAgo(q.data.fetchedAt, now)}</>}
          </p>
        </div>
        {followed.length > 0 && (
          <button type="button" onClick={() => q.refetch()} disabled={q.isFetching} className="icon-btn" aria-label="Refresh your news">
            <RefreshCw size={14} className={q.isFetching ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        )}
      </div>

      {followed.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500/30 to-fuchsia-500/30">
            <Search size={20} className="text-indigo-200" />
          </span>
          <div>
            <p className="font-medium text-white">You're not following any stocks yet</p>
            <p className="mt-1 text-sm text-slate-400">Open a stock and click “Follow” to get its news here. Try one of these:</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {SUGGESTED.map((s) => (
              <Link key={s.symbol} to={stockPath(s.symbol)} className="chip">
                {s.name}
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <>
          {followed.length > 1 && (
            <div className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4">
              {[{ symbol: null, name: "All" }, ...followed].map((f) => {
                const count = f.symbol
                  ? q.data?.stocks?.find((s) => s.symbol === f.symbol)?.count
                  : q.data?.items?.length;
                const active = filter === f.symbol;
                return (
                  <button
                    key={f.symbol || "all"}
                    type="button"
                    onClick={() => {
                      setFilter(f.symbol);
                      setLimit(PAGE);
                    }}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs transition ${
                      active ? "bg-indigo-500/20 text-indigo-100 ring-1 ring-indigo-400/40" : "text-slate-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {f.name} {count != null && <span className="text-slate-500">{count}</span>}
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {q.isLoading ? (
              <CardSkeleton count={3} />
            ) : q.isError ? (
              <div className="md:col-span-2 lg:col-span-3">
                <ErrorState title="Couldn't load your news" message={errorMessage(q.error)} onRetry={() => q.refetch()} />
              </div>
            ) : items.length === 0 ? (
              <p className="text-sm text-slate-400 md:col-span-2 lg:col-span-3">No recent news for these stocks. Check back later.</p>
            ) : (
              items.slice(0, limit).map((a, i) => (
                <FeedCard key={a.id} article={a} now={now} isNew={isNew(a)} delay={Math.min(i, 8) * 30} />
              ))
            )}
          </div>

          {items.length > limit && (
            <div className="mt-6 text-center">
              <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="chip">
                Show more ({items.length - limit} left)
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
