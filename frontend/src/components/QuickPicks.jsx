import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Clock, Flame, Zap } from "lucide-react";
import { api, stockPath } from "../api/client";
import { useRecentSearches } from "../hooks/useStores";

function Row({ icon, label, children }) {
  const Icon = icon;
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <span className="mr-1 inline-flex items-center gap-1 text-xs uppercase tracking-wider text-slate-500">
        <Icon size={13} /> {label}
      </span>
      {children}
    </div>
  );
}

function StockChip({ symbol, name, sub }) {
  return (
    <Link to={stockPath(symbol)} className="chip">
      <span className="max-w-[10rem] truncate">{name}</span>
      {sub && <span className="text-xs text-slate-500">{sub}</span>}
    </Link>
  );
}

export default function QuickPicks() {
  const recent = useRecentSearches();
  const { data: popular } = useQuery({ queryKey: ["popular"], queryFn: api.popular, staleTime: Infinity });
  const { data: trending = [] } = useQuery({ queryKey: ["trending"], queryFn: api.trending, staleTime: 5 * 60_000 });

  const picks = [...(popular?.india || []).slice(0, 8), ...(popular?.global || []).slice(0, 4)];

  return (
    <div className="mt-6 space-y-3">
      {recent.items.length > 0 && (
        <Row icon={Clock} label="Recent">
          {recent.items.slice(0, 6).map((r) => (
            <StockChip key={r.symbol} symbol={r.symbol} name={r.name} />
          ))}
          <button type="button" onClick={recent.clear} className="text-xs text-slate-500 underline-offset-2 hover:text-slate-300 hover:underline">
            clear
          </button>
        </Row>
      )}
      {trending.length > 0 && (
        <Row icon={Flame} label="Trending">
          {trending.slice(0, 6).map((t) => (
            <StockChip key={t.symbol} symbol={t.symbol} name={t.name} />
          ))}
        </Row>
      )}
      {picks.length > 0 && (
        <Row icon={Zap} label="Popular">
          {picks.map((s) => (
            <StockChip key={s.symbol} symbol={s.symbol} name={s.shortName} sub={s.country === "US" ? "US" : null} />
          ))}
        </Row>
      )}
    </div>
  );
}
