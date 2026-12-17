import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Newspaper, RefreshCw, TriangleAlert } from "lucide-react";
import { api, errorMessage } from "../api/client";
import { timeAgo } from "../lib/format";
import { useHeadlineCountry } from "../hooks/useStores";
import { useNow } from "../hooks/useNow";
import CountryTabs from "./CountryTabs";
import SourceAvatar from "./SourceAvatar";
import { CardSkeleton, EmptyState, ErrorState } from "./States";

const PAGE = 13;

function HeadlineCard({ article, featured, now, delay }) {
  const [imgOk, setImgOk] = useState(true);
  const showImage = featured && article.image && imgOk;
  return (
    <a
      href={article.url}
      target="_blank"
      rel="noopener noreferrer"
      style={{ animationDelay: `${delay}ms` }}
      className={`card group flex animate-fade-up flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.05] ${
        featured ? "md:col-span-2 md:flex-row" : ""
      }`}
    >
      {showImage && (
        <img
          src={article.image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgOk(false)}
          className="h-48 w-full object-cover transition duration-500 group-hover:scale-[1.02] md:h-auto md:w-2/5"
        />
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <SourceAvatar name={article.source} />
          <span className="truncate font-medium text-slate-300">{article.source}</span>
          {article.publishedAt && (
            <>
              <span aria-hidden="true">·</span>
              <time dateTime={article.publishedAt} className="shrink-0">{timeAgo(article.publishedAt, now)}</time>
            </>
          )}
          <ArrowUpRight size={15} className="ml-auto shrink-0 opacity-0 transition group-hover:opacity-100" />
        </div>
        <h3
          className={`line-clamp-3 font-display font-semibold leading-snug text-slate-100 transition group-hover:text-white ${
            featured ? "text-xl sm:text-2xl" : "text-[15px]"
          }`}
        >
          {article.title}
        </h3>
        {article.snippet && (
          <p className={`text-sm text-slate-400 ${featured ? "line-clamp-4" : "line-clamp-2"}`}>{article.snippet}</p>
        )}
        {article.alsoReportedBy?.length > 0 && (
          <p className="mt-auto pt-1 text-[11px] text-slate-500" title={article.alsoReportedBy.join(", ")}>
            Also reported by {article.alsoReportedBy.length} other source{article.alsoReportedBy.length > 1 ? "s" : ""}
          </p>
        )}
      </div>
    </a>
  );
}

export default function HeadlineFeed() {
  const [country, setCountry] = useHeadlineCountry();
  const now = useNow();
  const { data: meta } = useQuery({ queryKey: ["countries"], queryFn: api.countries, staleTime: Infinity });
  const q = useQuery({
    queryKey: ["headlines", country],
    queryFn: () => api.headlines(country),
    staleTime: 5 * 60_000,
    // RSS headlines are free, but keep traffic low: refresh on its own only every 3 hours
    refetchInterval: 3 * 60 * 60_000,
    placeholderData: keepPreviousData,
  });

  // a tab saved earlier may have been switched off on the server (e.g. "us"): fall back to the default
  useEffect(() => {
    if (meta?.countries?.length && !meta.countries.some((c) => c.code === country)) setCountry(meta.default || "global");
  }, [meta, country, setCountry]);

  // source filter + "show more" reset whenever the country changes
  const [view, setView] = useState({ country, source: null, limit: PAGE });
  const current = view.country === country ? view : { country, source: null, limit: PAGE };
  const update = (patch) => setView({ ...current, ...patch });

  const items = useMemo(() => q.data?.items || [], [q.data]);
  const topSources = useMemo(() => {
    const counts = {};
    items.forEach((a) => (counts[a.source] = (counts[a.source] || 0) + 1));
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [items]);
  const failed = (q.data?.sources || []).filter((s) => !s.ok).map((s) => s.name);

  const filtered = useMemo(() => {
    const list = current.source ? items.filter((a) => a.source === current.source) : items;
    // lead with a recent story that has a picture, if one is near the top
    const i = list.slice(0, 6).findIndex((a) => a.image);
    return i > 0 ? [list[i], ...list.slice(0, i), ...list.slice(i + 1)] : list;
  }, [items, current.source]);
  const shown = filtered.slice(0, current.limit);
  const countryName = meta?.countries?.find((c) => c.code === country)?.name || "Global";

  return (
    <section className="mx-auto mt-12 max-w-6xl px-4">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="section-title flex items-center gap-2">
            <Newspaper size={18} className="text-indigo-300" /> Market headlines
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Business and markets news · {countryName}
            {q.data?.fetchedAt && <> · updated {timeAgo(q.data.fetchedAt, now)}</>}
          </p>
        </div>
        <button type="button" onClick={() => q.refetch()} disabled={q.isFetching} className="icon-btn" aria-label="Refresh headlines">
          <RefreshCw size={14} className={q.isFetching ? "animate-spin" : ""} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      <CountryTabs countries={meta?.countries || []} value={country} onChange={setCountry} />

      {topSources.length > 1 && (
        <div className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4">
          <button
            type="button"
            onClick={() => update({ source: null })}
            className={`shrink-0 rounded-full px-3 py-1 text-xs transition ${!current.source ? "bg-indigo-500/20 text-indigo-100 ring-1 ring-indigo-400/40" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}
          >
            All sources
          </button>
          {topSources.map(([name, count]) => (
            <button
              key={name}
              type="button"
              onClick={() => update({ source: current.source === name ? null : name })}
              className={`shrink-0 rounded-full px-3 py-1 text-xs transition ${current.source === name ? "bg-indigo-500/20 text-indigo-100 ring-1 ring-indigo-400/40" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}
            >
              {name} <span className="text-slate-500">{count}</span>
            </button>
          ))}
        </div>
      )}

      {(q.data?.stale || failed.length > 0) && !q.isLoading && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-amber-300/80" title={failed.join(", ")}>
          <TriangleAlert size={13} />
          {q.data?.stale ? "Sources are unreachable right now; showing the last saved headlines." : `${failed.length} source(s) unavailable right now.`}
        </p>
      )}

      <div className={`mt-5 grid gap-4 transition-opacity md:grid-cols-2 lg:grid-cols-3 ${q.isPlaceholderData ? "opacity-50" : ""}`}>
        {q.isLoading ? (
          <CardSkeleton count={6} />
        ) : q.isError ? (
          <div className="md:col-span-2 lg:col-span-3">
            <ErrorState title="Couldn't load headlines" message={errorMessage(q.error)} onRetry={() => q.refetch()} />
          </div>
        ) : shown.length === 0 ? (
          <div className="md:col-span-2 lg:col-span-3">
            <EmptyState icon={Newspaper} title="No headlines right now">Try another country or refresh in a minute.</EmptyState>
          </div>
        ) : (
          shown.map((a, i) => <HeadlineCard key={a.id} article={a} featured={i === 0} now={now} delay={Math.min(i, 10) * 30} />)
        )}
      </div>

      {filtered.length > current.limit && (
        <div className="mt-6 text-center">
          <button type="button" onClick={() => update({ limit: current.limit + 12 })} className="chip">
            Show more ({filtered.length - current.limit} left)
          </button>
        </div>
      )}
    </section>
  );
}
