import { useMemo, useState } from "react";
import { ArrowUpRight, EyeOff, Newspaper, RefreshCw } from "lucide-react";
import { errorMessage } from "../api/client";
import { timeAgo } from "../lib/format";
import { useNow } from "../hooks/useNow";
import SourceAvatar from "./SourceAvatar";
import { CardSkeleton, EmptyState, ErrorState } from "./States";

const LABEL_STYLE = {
  positive: { bar: "bg-emerald-400", pill: "bg-emerald-500/15 text-emerald-200" },
  negative: { bar: "bg-rose-400", pill: "bg-rose-500/15 text-rose-200" },
  neutral: { bar: "bg-slate-500", pill: "bg-white/[0.06] text-slate-300" },
};

const FILTERS = ["all", "positive", "negative", "neutral"];

export default function StockNewsFeed({ query, analysis, highlight, onRefresh, refreshing }) {
  const now = useNow();
  const [filter, setFilter] = useState("all");
  const [hideOffTopic, setHideOffTopic] = useState(true);

  const items = useMemo(() => query.data?.items || [], [query.data]);
  const labels = analysis?.articleSentiment || {};
  const offTopic = new Set(analysis?.irrelevant || []);
  const citeNumber = Object.fromEntries((analysis?.sources || []).map((s) => [s.id, s.n]));
  const counts = { all: items.length };
  for (const a of items) if (labels[a.id]) counts[labels[a.id]] = (counts[labels[a.id]] || 0) + 1;

  // a cited article stays visible even if the current filter would hide it
  const visible = items.filter(
    (a) =>
      a.id === highlight?.id ||
      ((filter === "all" || labels[a.id] === filter) && !(hideOffTopic && offTopic.has(a.id)))
  );
  const working = (query.data?.sources || []).filter((s) => s.ok && s.count > 0).map((s) => s.name);
  const failed = (query.data?.sources || []).filter((s) => !s.ok).map((s) => s.name);

  return (
    <div className="card flex flex-col p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="section-title flex items-center gap-2">
          <Newspaper size={18} className="text-indigo-300" /> Latest news
          {items.length > 0 && <span className="text-sm font-normal text-slate-500">{items.length}</span>}
        </h2>
        <button type="button" onClick={onRefresh} disabled={refreshing || query.isLoading} className="icon-btn" aria-label="Refresh news">
          <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
        </button>
      </div>

      {working.length > 0 && (
        <p className="mt-1 text-xs text-slate-500" title={failed.length ? `Unavailable: ${failed.join(", ")}` : undefined}>
          From {working.join(" · ")}
          {query.data?.fetchedAt && <> · fetched {timeAgo(query.data.fetchedAt, now)}</>}
        </p>
      )}

      {analysis?.articleSentiment && items.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-2.5 py-1 text-xs capitalize transition ${
                filter === f ? "bg-indigo-500/20 text-indigo-100 ring-1 ring-indigo-400/40" : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              {f} <span className="text-slate-500">{counts[f] || 0}</span>
            </button>
          ))}
          {offTopic.size > 0 && (
            <button
              type="button"
              onClick={() => setHideOffTopic((v) => !v)}
              className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-slate-400 transition hover:bg-white/5 hover:text-white"
            >
              <EyeOff size={12} /> {hideOffTopic ? `Show ${offTopic.size} off-topic` : "Hide off-topic"}
            </button>
          )}
        </div>
      )}

      <div className="thin-scrollbar mt-3 lg:max-h-[calc(100vh-13rem)] lg:overflow-y-auto lg:pr-1">
        {query.isLoading ? (
          <div className="space-y-3">
            <CardSkeleton count={5} />
          </div>
        ) : query.isError ? (
          <ErrorState title="Couldn't load news" message={errorMessage(query.error)} onRetry={() => query.refetch()} />
        ) : visible.length === 0 ? (
          <EmptyState icon={Newspaper} title={items.length ? "No articles match this filter" : "No recent news found"}>
            {items.length ? "Try another filter." : "Try the full company name, or check back later."}
          </EmptyState>
        ) : (
          <ul className="space-y-1">
            {visible.map((a) => {
              const label = labels[a.id];
              const style = LABEL_STYLE[label];
              const isOffTopic = offTopic.has(a.id);
              const n = citeNumber[a.id];
              return (
                <li key={a.id} id={`news-${a.id}`} className="relative scroll-mt-24">
                  <a
                    href={a.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`group flex gap-3 rounded-xl border border-transparent p-3 transition hover:border-white/10 hover:bg-white/[0.04] ${isOffTopic ? "opacity-50" : ""}`}
                  >
                    <span className={`w-1 shrink-0 self-stretch rounded-full ${style ? style.bar : "bg-white/10"}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <SourceAvatar name={a.source} size="sm" />
                        <span className="truncate font-medium text-slate-300">{a.source}</span>
                        {a.publishedAt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <time dateTime={a.publishedAt} className="shrink-0">{timeAgo(a.publishedAt, now)}</time>
                          </>
                        )}
                        {n && <span className="ml-auto shrink-0 rounded bg-indigo-500/15 px-1.5 text-[10px] font-semibold text-indigo-200">{n}</span>}
                        <ArrowUpRight size={14} className={`shrink-0 opacity-0 transition group-hover:opacity-100 ${n ? "" : "ml-auto"}`} />
                      </div>
                      <h3 className="mt-1 text-[15px] font-medium leading-snug text-slate-100 group-hover:text-white">{a.title}</h3>
                      {a.snippet && <p className="mt-1 line-clamp-2 text-sm text-slate-400">{a.snippet}</p>}
                      {(label || isOffTopic || a.alsoReportedBy?.length > 0) && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                          {label && <span className={`rounded-md px-1.5 py-0.5 capitalize ${style.pill}`}>{label}</span>}
                          {isOffTopic && <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-slate-400">Off-topic</span>}
                          {a.alsoReportedBy?.length > 0 && (
                            <span className="text-slate-500" title={a.alsoReportedBy.join(", ")}>
                              +{a.alsoReportedBy.length} more source{a.alsoReportedBy.length > 1 ? "s" : ""}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </a>
                  {highlight?.id === a.id && (
                    <span key={highlight.nonce} className="pointer-events-none absolute inset-0 animate-flash rounded-xl" />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
