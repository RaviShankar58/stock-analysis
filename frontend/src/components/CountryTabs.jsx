import { useEffect, useRef } from "react";

export default function CountryTabs({ countries = [], value, onChange }) {
  const stripRef = useRef(null);
  const refs = useRef({});

  // keep the selected tab visible on small screens (scrolls the strip only, never the page)
  useEffect(() => {
    const strip = stripRef.current;
    const tab = refs.current[value];
    if (!strip || !tab) return;
    strip.scrollTo({ left: tab.offsetLeft - strip.clientWidth / 2 + tab.clientWidth / 2, behavior: "smooth" });
  }, [value, countries.length]);

  return (
    <div ref={stripRef} role="tablist" aria-label="Country" className="no-scrollbar relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {countries.map((c) => {
        const active = c.code === value;
        return (
          <button
            key={c.code}
            ref={(el) => {
              refs.current[c.code] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(c.code)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition ${
              active
                ? "border-indigo-400/60 bg-indigo-500 font-medium text-white shadow-lg shadow-indigo-500/30"
                : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            <span aria-hidden="true">{c.flag}</span>
            {c.name}
          </button>
        );
      })}
    </div>
  );
}
