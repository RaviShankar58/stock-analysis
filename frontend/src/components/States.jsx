import { CircleAlert, RefreshCw } from "lucide-react";

export function SkeletonLines({ lines = 3 }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton h-3.5" style={{ width: `${92 - i * 14}%` }} />
      ))}
    </div>
  );
}

export function CardSkeleton({ count = 6 }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className="card space-y-3 p-4">
      <div className="skeleton h-3 w-1/3" />
      <SkeletonLines lines={3} />
    </div>
  ));
}

export function ErrorState({ title = "Couldn't load this", message, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-500/20 bg-rose-500/[0.06] p-6 text-center">
      <CircleAlert className="text-rose-300" size={22} />
      <div>
        <p className="font-medium text-rose-100">{title}</p>
        {message && <p className="mt-1 text-sm text-rose-200/70">{message}</p>}
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="icon-btn">
          <RefreshCw size={14} /> Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-white/10 p-8 text-center">
      {Icon && <Icon className="text-slate-500" size={22} />}
      <p className="font-medium text-slate-300">{title}</p>
      {children && <p className="max-w-sm text-sm text-slate-500">{children}</p>}
    </div>
  );
}
