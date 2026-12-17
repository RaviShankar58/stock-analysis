import { useId } from "react";
import {
  BadgeCheck, Calendar, FileText, Gavel, Globe, Handshake, Info, Landmark, LoaderCircle, Package,
  RefreshCw, ShieldAlert, Sparkles, Telescope, TrendingDown, TrendingUp, Users,
} from "lucide-react";
import { errorMessage } from "../api/client";
import { timeAgo } from "../lib/format";
import { EmptyState, ErrorState, SkeletonLines } from "./States";

const SENTIMENT = {
  bullish: { label: "Bullish", text: "text-emerald-300" },
  bearish: { label: "Bearish", text: "text-rose-300" },
  mixed: { label: "Mixed", text: "text-amber-300" },
  neutral: { label: "Neutral", text: "text-slate-300" },
};

const RISK = {
  low: { label: "Low", level: 1, bar: "bg-emerald-400", text: "text-emerald-300" },
  moderate: { label: "Moderate", level: 2, bar: "bg-yellow-300", text: "text-yellow-200" },
  elevated: { label: "Elevated", level: 3, bar: "bg-orange-400", text: "text-orange-300" },
  high: { label: "High", level: 4, bar: "bg-rose-500", text: "text-rose-300" },
};

const SEVERITY = {
  high: "bg-rose-500/20 text-rose-200 ring-rose-400/40",
  medium: "bg-amber-500/15 text-amber-200 ring-amber-400/30",
  low: "bg-yellow-500/10 text-yellow-200 ring-yellow-400/20",
};

const EVENT_ICONS = {
  earnings: FileText, deal: Handshake, regulatory: Landmark, legal: Gavel, management: Users,
  rating: BadgeCheck, product: Package, macro: Globe, other: Info,
};

const TONES = {
  bull: { title: "Bull case", icon: TrendingUp, ring: "border-emerald-400/20 bg-emerald-500/[0.04]", head: "text-emerald-300", dot: "bg-emerald-400" },
  bear: { title: "Bear case", icon: TrendingDown, ring: "border-rose-400/20 bg-rose-500/[0.04]", head: "text-rose-300", dot: "bg-rose-400" },
};

// [3] chip: hover shows the article, click jumps to it in the news list.
function Cites({ nums, byN, onCite }) {
  return nums
    .filter((n) => byN[n])
    .map((n) => {
      const s = byN[n];
      return (
        <span key={n} className="group/cite relative ml-1 inline-block align-middle">
          <button
            type="button"
            onClick={() => onCite(s.id)}
            aria-label={`Source ${n}: ${s.title} (${s.source})`}
            className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-indigo-500/15 px-1 text-[11px] font-semibold text-indigo-200 ring-1 ring-inset ring-indigo-400/30 transition hover:bg-indigo-500/35 hover:text-white"
          >
            {n}
          </button>
          <span className="pointer-events-none invisible absolute bottom-full left-1/2 z-30 mb-2 w-64 -translate-x-1/2 rounded-xl border border-white/10 bg-ink-900 p-3 text-left text-xs opacity-0 shadow-2xl shadow-black/60 transition group-focus-within/cite:visible group-focus-within/cite:opacity-100 group-hover/cite:visible group-hover/cite:opacity-100">
            <span className="block font-medium text-slate-300">{s.source}</span>
            <span className="mt-1 block leading-snug text-slate-100">{s.title}</span>
            <span className="mt-1.5 block text-indigo-300">Click to view in the news list</span>
          </span>
        </span>
      );
    });
}

function SentimentGauge({ score, sentiment, confidence }) {
  const gradientId = `gauge${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const angle = (Math.max(-100, Math.min(100, score)) / 100) * 90;
  const s = SENTIMENT[sentiment] || SENTIMENT.neutral;
  return (
    <div className="flex flex-col items-center text-center">
      <svg viewBox="0 0 120 68" className="w-36" role="img" aria-label={`News sentiment ${s.label}, score ${score}`}>
        <defs>
          <linearGradient id={gradientId} x1="0" x2="1">
            <stop offset="0" stopColor="#fb7185" />
            <stop offset="0.5" stopColor="#94a3b8" />
            <stop offset="1" stopColor="#34d399" />
          </linearGradient>
        </defs>
        <path d="M12 60 A48 48 0 0 1 108 60" fill="none" stroke={`url(#${gradientId})`} strokeWidth="9" strokeLinecap="round" />
        <g className="animate-needle" style={{ "--angle": `${angle}deg`, transformOrigin: "60px 60px" }}>
          <line x1="60" y1="60" x2="60" y2="20" stroke="white" strokeWidth="3" strokeLinecap="round" />
        </g>
        <circle cx="60" cy="60" r="5" fill="white" />
      </svg>
      <p className={`font-display text-lg font-semibold ${s.text}`}>{s.label}</p>
      <p className="text-xs text-slate-500">
        score {score > 0 ? "+" : ""}
        {score} · confidence {confidence}%
      </p>
    </div>
  );
}

function RiskMeter({ level, reason }) {
  const r = RISK[level] || RISK.moderate;
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-slate-500">Warning level</p>
      <p className={`mt-1 font-display text-lg font-semibold ${r.text}`}>{r.label}</p>
      <div className="mt-2 flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            style={{ transitionDelay: `${i * 80}ms` }}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= r.level ? r.bar : "bg-white/10"}`}
          />
        ))}
      </div>
      {reason && <p className="mt-2 text-xs leading-relaxed text-slate-400">{reason}</p>}
    </div>
  );
}

function Coverage({ analysis }) {
  const labels = Object.values(analysis.articleSentiment || {});
  const count = (l) => labels.filter((x) => x === l).length;
  const parts = [
    { key: "positive", n: count("positive"), cls: "bg-emerald-400" },
    { key: "neutral", n: count("neutral"), cls: "bg-slate-500" },
    { key: "negative", n: count("negative"), cls: "bg-rose-400" },
  ];
  const total = labels.length || 1;
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-slate-500">Coverage</p>
      <p className="mt-1 font-display text-lg font-semibold text-white">
        {analysis.articleCount} articles <span className="text-sm font-normal text-slate-400">· {analysis.sourceCount} sources</span>
      </p>
      <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-white/10">
        {parts.map((p) => (
          <span key={p.key} className={`${p.cls} transition-all duration-700`} style={{ width: `${(p.n / total) * 100}%` }} title={`${p.n} ${p.key}`} />
        ))}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
        {parts.map((p) => (
          <span key={p.key} className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className={`h-1.5 w-1.5 rounded-full ${p.cls}`} /> {p.n} {p.key}
          </span>
        ))}
      </p>
    </div>
  );
}

function TradeoffList({ tone, items, byN, onCite }) {
  const t = TONES[tone];
  const Icon = t.icon;
  return (
    <div className={`rounded-xl border p-4 ${t.ring}`}>
      <h3 className={`flex items-center gap-2 font-display font-semibold ${t.head}`}>
        <Icon size={17} /> {t.title}
      </h3>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Nothing clear in recent news.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {items.map((p, i) => (
            <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-slate-200">
              <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${t.dot}`} />
              <span>
                {p.text}
                <Cites nums={p.sources} byN={byN} onCite={onCite} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AnalysisLoading({ stage }) {
  const steps = ["Collecting news from multiple sources", "Reading the headlines", "Weighing the bull and bear case"];
  const current = stage === "news" ? 0 : 2;
  return (
    <div className="card p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <Sparkles size={18} className="text-indigo-300" />
        <h2 className="section-title">AI take</h2>
      </div>
      <ol className="mt-5 space-y-3">
        {steps.map((label, i) => (
          <li key={label} className={`flex items-center gap-3 text-sm ${i <= current ? "text-slate-200" : "text-slate-500"}`}>
            {i < current ? (
              <BadgeCheck size={17} className="text-emerald-400" />
            ) : i === current ? (
              <LoaderCircle size={17} className="animate-spin text-indigo-300" />
            ) : (
              <span className="mx-[3px] h-[11px] w-[11px] rounded-full border border-white/20" />
            )}
            {label}
          </li>
        ))}
      </ol>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-24 rounded-xl" />
        ))}
      </div>
      <div className="mt-6">
        <SkeletonLines lines={4} />
      </div>
    </div>
  );
}

function GetInsights({ newsLoading, newsCount, onGenerate }) {
  return (
    <div className="card relative overflow-hidden p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-indigo-500/15 blur-3xl" />
      <div className="flex items-center gap-2">
        <Sparkles size={18} className="text-indigo-300" />
        <h2 className="section-title">AI take</h2>
      </div>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-slate-300">
        Get an AI read on the bull and bear case, red flags and what to watch next, written from the latest headlines with every
        point linked to its source.
      </p>
      <ul className="mt-4 grid gap-2 text-sm text-slate-400 sm:grid-cols-3">
        <li className="flex items-center gap-2"><TrendingUp size={15} className="text-emerald-300" /> Bull vs bear case</li>
        <li className="flex items-center gap-2"><ShieldAlert size={15} className="text-rose-300" /> Red flags</li>
        <li className="flex items-center gap-2"><Telescope size={15} className="text-sky-300" /> What to watch</li>
      </ul>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onGenerate}
          disabled={newsLoading || newsCount === 0}
          className="group relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-5 py-2.5 font-medium text-white shadow-lg shadow-indigo-500/25 transition hover:shadow-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
          <Sparkles size={16} className="relative" />
          <span className="relative">Get AI insights</span>
        </button>
        <span className="text-xs text-slate-500">
          {newsLoading
            ? "Collecting news first…"
            : newsCount === 0
              ? "No recent news to analyse."
              : `Reads ${Math.min(newsCount, 15)} headlines · runs only when you click`}
        </span>
      </div>
    </div>
  );
}

export default function AnalysisPanel({ query, newsLoading, newsCount, onCite, onRefresh, refreshing }) {
  if (query.isLoading) return <AnalysisLoading stage="news" />;
  if (query.data?.notGenerated) {
    if (refreshing) return <AnalysisLoading stage="ai" />;
    return <GetInsights newsLoading={newsLoading} newsCount={newsCount} onGenerate={onRefresh} />;
  }
  if (query.isError) {
    return <ErrorState title="Couldn't analyse this stock" message={errorMessage(query.error)} onRetry={() => query.refetch()} />;
  }
  const a = query.data;
  if (!a) return null;
  if (a.engine === "none") {
    return (
      <div className="card p-6">
        <EmptyState icon={Sparkles} title="Nothing to analyse yet">{a.summary}</EmptyState>
      </div>
    );
  }

  const byN = Object.fromEntries(a.sources.map((s) => [s.n, s]));
  const isAi = a.engine === "ai";

  return (
    <div className="card animate-fade-up p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles size={18} className="text-indigo-300" />
          <h2 className="section-title">{isAi ? "AI take" : "Quick take"}</h2>
          <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] text-slate-400" title={isAi ? a.model : undefined}>
            {isAi ? a.provider : "Keyword scan"}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span>Generated {timeAgo(a.generatedAt)}</span>
          <button type="button" onClick={onRefresh} disabled={refreshing} className="icon-btn">
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} /> Re-analyse
          </button>
        </div>
      </div>

      {!isAi && (
        <p className="mt-4 flex gap-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.06] p-3 text-xs leading-relaxed text-amber-100/90">
          <Info size={15} className="mt-0.5 shrink-0" />
          <span>
            AI analysis is unavailable ({a.fallbackReason || "no provider"}), so this is a simple keyword scan of the headlines. Add a
            free GROQ_API_KEY or OPENROUTER_API_KEY to backend/.env for a written analysis.
          </span>
        </p>
      )}

      <div className="mt-5 grid gap-5 rounded-xl border border-white/[0.06] bg-black/20 p-4 sm:grid-cols-3">
        <SentimentGauge score={a.sentimentScore} sentiment={a.sentiment} confidence={a.confidence} />
        <RiskMeter level={a.riskLevel} reason={a.riskReason} />
        <Coverage analysis={a} />
      </div>

      {a.summary && <p className="mt-5 text-[15px] leading-relaxed text-slate-200">{a.summary}</p>}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <TradeoffList tone="bull" items={a.bullPoints} byN={byN} onCite={onCite} />
        <TradeoffList tone="bear" items={a.bearPoints} byN={byN} onCite={onCite} />
      </div>

      {a.redFlags?.length > 0 ? (
        <div className="mt-5 rounded-xl border border-rose-400/25 bg-rose-500/[0.06] p-4">
          <h3 className="flex items-center gap-2 font-display font-semibold text-rose-200">
            <ShieldAlert size={17} /> Red flags
          </h3>
          <ul className="mt-3 space-y-2.5">
            {a.redFlags.map((f, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-200">
                <span className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase ring-1 ring-inset ${SEVERITY[f.severity]}`}>
                  {f.severity}
                </span>
                <span>
                  {f.text}
                  <Cites nums={f.sources} byN={byN} onCite={onCite} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        isAi && (
          <p className="mt-5 flex items-center gap-2 text-sm text-slate-400">
            <BadgeCheck size={16} className="text-emerald-400" /> No serious red flags in recent coverage.
          </p>
        )
      )}

      {(a.keyEvents?.length > 0 || a.watchNext?.length > 0) && (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {a.keyEvents?.length > 0 && (
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-300">
                <Calendar size={15} /> Key events
              </h3>
              <ul className="mt-3 space-y-2">
                {a.keyEvents.map((e, i) => {
                  const Icon = EVENT_ICONS[e.type] || Info;
                  return (
                    <li key={i} className="flex gap-2.5 text-sm text-slate-300">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-white/[0.06]" title={e.type}>
                        <Icon size={13} className="text-slate-400" />
                      </span>
                      <span className="pt-0.5">
                        {e.text}
                        <Cites nums={e.sources} byN={byN} onCite={onCite} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {a.watchNext?.length > 0 && (
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-300">
                <Telescope size={15} /> What to watch next
              </h3>
              <ul className="mt-3 space-y-2">
                {a.watchNext.map((w, i) => (
                  <li key={i} className="flex gap-2.5 text-sm text-slate-300">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <p className="mt-6 border-t border-white/[0.06] pt-4 text-xs leading-relaxed text-slate-500">
        {a.disclaimer}
        {isAi && a.model && <> Model: {a.model}.</>}
      </p>
    </div>
  );
}
