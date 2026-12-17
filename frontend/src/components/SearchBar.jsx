import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Clock, CornerDownLeft, LoaderCircle, Search, X } from "lucide-react";
import { api, stockPath } from "../api/client";
import { useDebounce } from "../hooks/useDebounce";
import { useRecentSearches } from "../hooks/useStores";

function Highlight({ text = "", query }) {
  const i = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  );
}

// Combobox: recent searches (this browser) + live suggestions from the API.
// Keyboard: "/" focuses, arrows move, Enter opens, Esc closes.
export default function SearchBar({ size = "lg", autoFocus = false }) {
  const navigate = useNavigate();
  const listId = useId();
  const inputRef = useRef(null);
  const boxRef = useRef(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const q = query.trim();
  const debounced = useDebounce(q, 150);
  const recent = useRecentSearches();

  const { data: results = [], isFetching } = useQuery({
    queryKey: ["search", debounced.toLowerCase()],
    queryFn: () => api.search(debounced),
    enabled: debounced.length > 0,
    staleTime: 10 * 60_000,
    placeholderData: keepPreviousData,
  });

  const options = useMemo(() => {
    const ql = q.toLowerCase();
    const recentHits = (
      ql
        ? recent.items.filter((r) => r.symbol.toLowerCase().startsWith(ql) || r.name.toLowerCase().includes(ql)).slice(0, 3)
        : recent.items
    ).map((r) => ({ kind: "recent", symbol: r.symbol, name: r.name, exchange: r.exchange }));
    if (!ql) return recentHits;
    const seen = new Set(recentHits.map((r) => r.symbol));
    const stocks = (debounced ? results : [])
      .filter((r) => !seen.has(r.symbol))
      .map((r) => ({ kind: "stock", symbol: r.symbol, name: r.shortName, exchange: r.exchange, ticker: r.ticker }));
    return [...recentHits, ...stocks, { kind: "text", symbol: q, name: q }];
  }, [q, debounced, results, recent.items]);

  const activeIndex = Math.min(active, Math.max(options.length - 1, 0));
  const showList = open && options.length > 0;

  // "/" anywhere on the page focuses the search box
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // close when clicking outside
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!boxRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const go = (opt) => {
    if (!opt) return;
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
    navigate(stockPath(opt.symbol));
  };

  const onKeyDown = (e) => {
    const n = Math.max(options.length, 1);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((activeIndex + 1) % n);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((activeIndex - 1 + n) % n);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (q || showList) go(options[activeIndex]);
    } else if (e.key === "Escape") {
      if (open) setOpen(false);
      else inputRef.current?.blur();
    }
  };

  const big = size === "lg";
  return (
    <div ref={boxRef} className="relative w-full text-left">
      <div
        className={`flex items-center gap-3 rounded-2xl border bg-ink-900/80 backdrop-blur transition ${
          showList
            ? "border-indigo-400/50 shadow-[0_0_0_4px_rgba(99,102,241,0.15)]"
            : "border-white/10 hover:border-white/20"
        } ${big ? "px-5 py-4" : "px-3 py-2"}`}
      >
        {isFetching ? (
          <LoaderCircle className="shrink-0 animate-spin text-indigo-300" size={big ? 22 : 17} />
        ) : (
          <Search className="shrink-0 text-slate-400" size={big ? 22 : 17} />
        )}
        <input
          ref={inputRef}
          role="combobox"
          aria-label="Search stocks"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList ? `${listId}-${activeIndex}` : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={big ? "Search a stock: Reliance, TCS, HDFC Bank, Zomato, AAPL…" : "Search stocks…"}
          className={`w-full min-w-0 bg-transparent text-white outline-none placeholder:text-slate-500 focus-visible:ring-0 ${big ? "text-lg" : "text-sm"}`}
          autoFocus={autoFocus}
          autoComplete="off"
          spellCheck={false}
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        ) : (
          <kbd className="hidden rounded-md border border-white/15 px-1.5 py-0.5 text-xs text-slate-400 sm:inline-block">/</kbd>
        )}
      </div>

      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="thin-scrollbar absolute inset-x-0 top-full z-50 mt-2 max-h-[22rem] animate-pop-in overflow-y-auto rounded-2xl border border-white/10 bg-ink-900/95 p-1.5 shadow-2xl shadow-black/50 backdrop-blur-xl"
        >
          {!q && (
            <li role="presentation" className="flex items-center justify-between px-3 pb-1 pt-2 text-[11px] uppercase tracking-wider text-slate-500">
              <span>Recent searches</span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={recent.clear}
                className="normal-case tracking-normal transition hover:text-slate-200"
              >
                Clear all
              </button>
            </li>
          )}
          {options.map((opt, i) => {
            const isActive = i === activeIndex;
            return (
              <li
                key={`${opt.kind}-${opt.symbol}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(opt)}
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${isActive ? "bg-white/[0.07]" : ""}`}
              >
                {opt.kind === "recent" && <Clock size={16} className="shrink-0 text-slate-500" />}
                {opt.kind === "stock" && (
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-indigo-500/15 text-[11px] font-semibold text-indigo-200">
                    {opt.name?.[0]?.toUpperCase()}
                  </span>
                )}
                {opt.kind === "text" && <Search size={16} className="shrink-0 text-slate-500" />}

                <div className="min-w-0 flex-1">
                  {opt.kind === "text" ? (
                    <p className="truncate text-sm text-slate-300">
                      Search news for <span className="font-medium text-white">“{opt.name}”</span>
                    </p>
                  ) : (
                    <>
                      <p className="truncate text-sm font-medium text-slate-100">
                        <Highlight text={opt.name} query={q} />
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        <Highlight text={opt.symbol} query={q} />
                        {opt.exchange && ` · ${opt.exchange}`}
                      </p>
                    </>
                  )}
                </div>

                {opt.kind === "recent" && (
                  <button
                    type="button"
                    aria-label={`Remove ${opt.name} from recent searches`}
                    onClick={(e) => {
                      e.stopPropagation();
                      recent.remove(opt.symbol);
                    }}
                    className="rounded-md p-1 text-slate-500 transition hover:bg-white/10 hover:text-white"
                  >
                    <X size={14} />
                  </button>
                )}
                {isActive && <CornerDownLeft size={14} className="shrink-0 text-slate-500" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
