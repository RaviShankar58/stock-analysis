import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BellRing, ChevronDown, LogOut, Send, Star } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { firstName, initials } from "../lib/authRules";
import { showInfo } from "../lib/toast";

/** Logged out: a catchy "Get stock alerts" button that leads to sign-up. */
export function AlertsCta() {
  const location = useLocation();
  const next = encodeURIComponent(location.pathname + location.search);
  return (
    <Link
      to={`/auth?mode=signup&next=${next}`}
      className="group relative inline-flex items-center gap-1.5 overflow-hidden rounded-lg bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-3 py-1.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition hover:shadow-fuchsia-500/30"
    >
      <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
      <BellRing size={15} className="relative origin-top group-hover:animate-ring" />
      <span className="relative hidden sm:inline">Get stock alerts</span>
      <span className="relative sm:hidden">Alerts</span>
    </Link>
  );
}

/** Logged in: initials avatar with a small account menu. */
export default function UserMenu() {
  const { user, signOut } = useAuth();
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

  if (!user) return null;
  const following = user.followedStocks?.length || 0;

  const logOut = () => {
    setOpen(false);
    signOut();
    showInfo("You're logged out");
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Account menu"
        className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] py-1 pl-1 pr-2 text-sm text-slate-200 transition hover:border-white/20 hover:bg-white/[0.08]"
      >
        <span className="grid h-7 w-7 place-items-center rounded-md bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-xs font-semibold text-white">
          {initials(user.name)}
        </span>
        <span className="hidden max-w-[8rem] truncate sm:inline">{firstName(user.name)}</span>
        <ChevronDown size={14} className={`text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 animate-pop-in rounded-2xl border border-white/10 bg-ink-900/95 p-2 shadow-2xl shadow-black/50 backdrop-blur-xl">
          <div className="px-3 py-2.5">
            <p className="truncate font-medium text-white">{user.name}</p>
            <p className="truncate text-xs text-slate-400">{user.email}</p>
          </div>
          <div className="my-1 border-t border-white/[0.06]" />
          <Link
            to="/#your-stocks"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-200 transition hover:bg-white/[0.06]"
          >
            <Star size={15} className="text-amber-400" />
            News for your stocks
            <span className="ml-auto rounded-full bg-white/10 px-1.5 text-xs tabular-nums text-slate-300">{following}</span>
          </Link>
          <div className="flex items-start gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-400">
            <Send size={15} className="mt-0.5 text-sky-400" />
            <span>
              Telegram alerts <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide">soon</span>
              <span className="mt-0.5 block text-xs text-slate-500">
                {user.phone ? `Phone on file: ${user.phone}` : "We'll let you know when it's ready"}
              </span>
            </span>
          </div>
          <div className="my-1 border-t border-white/[0.06]" />
          <button
            type="button"
            onClick={logOut}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
          >
            <LogOut size={15} /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

export function AccountArea({ hideAlertsCta }) {
  const { isLoggedIn } = useAuth();
  if (isLoggedIn) return <UserMenu />;
  return hideAlertsCta ? null : <AlertsCta />;
}
