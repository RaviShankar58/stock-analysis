import { useId, useState } from "react";
import { formatPrice } from "../lib/format";

// Small price chart. With `interactive`, hovering shows the date and close.
export default function Sparkline({ points, width = 160, height = 48, interactive = false, currency }) {
  const [hover, setHover] = useState(null);
  const gradientId = `spark${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  if (!points || points.length < 2) return null;

  const pad = 4;
  const values = points.map((p) => p.c);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x = (i) => pad + (i * (width - 2 * pad)) / (points.length - 1);
  const y = (v) => pad + (height - 2 * pad) * (1 - (v - min) / (max - min || 1));
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.c).toFixed(1)}`).join(" ");
  const up = values.at(-1) >= values[0];
  const color = up ? "#34d399" : "#fb7185";

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = ((e.clientX - rect.left) / rect.width) * width;
    const i = Math.round(((rel - pad) / (width - 2 * pad)) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  };

  const tipLeft = hover != null ? Math.min(width - 50, Math.max(50, x(hover))) : 0;

  return (
    <div className="relative shrink-0" style={{ width, height }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        role="img"
        aria-label={`Price trend over the last ${points.length} trading days, ${up ? "up" : "down"}`}
        onMouseMove={interactive ? onMove : undefined}
        onMouseLeave={interactive ? () => setHover(null) : undefined}
        className={interactive ? "cursor-crosshair" : ""}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.35" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line} L${x(points.length - 1)},${height} L${x(0)},${height} Z`} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {hover != null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1="0" y2={height} stroke="rgba(255,255,255,0.3)" strokeDasharray="2 2" />
            <circle cx={x(hover)} cy={y(points[hover].c)} r="3.5" fill={color} stroke="#070b17" strokeWidth="2" />
          </>
        )}
      </svg>
      {hover != null && (
        <div
          className="pointer-events-none absolute -top-8 whitespace-nowrap rounded-md border border-white/10 bg-ink-900 px-2 py-0.5 text-[11px] text-slate-200 shadow-lg"
          style={{ left: tipLeft, transform: "translateX(-50%)" }}
        >
          {new Date(points[hover].t).toLocaleDateString(undefined, { day: "numeric", month: "short" })} ·{" "}
          {formatPrice(points[hover].c, currency)}
        </div>
      )}
    </div>
  );
}
