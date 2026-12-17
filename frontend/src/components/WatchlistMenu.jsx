import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Star, X } from "lucide-react";
import { stockPath } from "../api/client";
import { useWatchlist } from "../hooks/useStores";

export default function WatchlistMenu() {
  const { items, remove, synced } = useWatchlist();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="icon-btn">
        <Star size={16} className={items.length ? "fill-amber-400 text-amber-400" : ""} />
        <span className="hidden sm:inline">{synced ? "My stocks" : "Watchlist"}</span>
        {items.length > 0 && (
          <span className="rounded-full bg-white/10 px-1.5 text-xs tabular-nums text-slate-200">{items.length}</span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 animate-pop-in rounded-2xl border border-white/10 bg-ink-900/95 p-2 shadow-2xl shadow-black/50 backdrop-blur-xl">
          {items.length === 0 ? (
            <p className="px-3 py-4 text-center text-sm text-slate-400">
              {synced
                ? "Follow a stock to keep it here and see its news on your home page."
                : "Star a stock to keep it here. It's saved in this browser, no account needed."}
            </p>
          ) : (
            <ul className="thin-scrollbar max-h-80 overflow-y-auto">
              {items.map((w) => (
                <li key={w.symbol} className="group flex items-center rounded-xl transition hover:bg-white/[0.06]">
                  <Link to={stockPath(w.symbol)} onClick={() => setOpen(false)} className="min-w-0 flex-1 px-3 py-2">
                    <p className="truncate text-sm font-medium text-slate-100">{w.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      {w.symbol}
                      {w.exchange && ` · ${w.exchange}`}
                    </p>
                  </Link>
                  <button
                    type="button"
                    aria-label={synced ? `Unfollow ${w.name}` : `Remove ${w.name} from watchlist`}
                    onClick={() => remove(w.symbol)}
                    className="mr-2 rounded-md p-1 text-slate-500 opacity-0 transition hover:bg-white/10 hover:text-white focus:opacity-100 group-hover:opacity-100"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
