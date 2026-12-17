import { useEffect } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, BellRing, Newspaper, Sparkles, Star } from "lucide-react";
import { api } from "../api/client";
import AppHeader from "../components/AppHeader";
import LoginForm from "../components/auth/LoginForm";
import SignupForm from "../components/auth/SignupForm";
import { useAuth } from "../hooks/useAuth";
import { firstName, safeNext } from "../lib/authRules";
import { watchlistStore } from "../lib/storage";
import { showSuccess } from "../lib/toast";

const SLIDE = "duration-700 ease-[cubic-bezier(0.65,0,0.35,1)]";

const PERKS = [
  { icon: Star, text: "Follow up to 20 NSE and US stocks" },
  { icon: Newspaper, text: "One feed with the latest news on all of them" },
  { icon: BellRing, text: "Telegram alerts when big news breaks (coming soon)" },
];

/** The gradient panel that slides over whichever form is not in use (desktop). */
function SlidingPanel({ mode, onSwitch }) {
  const showSignupPitch = mode === "login";
  return (
    <div
      className={`absolute inset-y-0 left-0 z-20 hidden w-1/2 overflow-hidden transition-transform md:block ${SLIDE} ${
        showSignupPitch ? "translate-x-full" : "translate-x-0"
      }`}
    >
      <div className="relative h-full bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600">
        <div className="absolute -left-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-20 -right-10 h-72 w-72 rounded-full bg-fuchsia-300/20 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.12)_1px,transparent_0)] [background-size:22px_22px]" />

        {/* pitch for new users (panel sits on the right, over the sign-up form) */}
        <div
          className={`absolute inset-0 flex flex-col justify-center p-10 transition-all ${
            showSignupPitch ? "translate-x-0 opacity-100 delay-300 duration-500" : "pointer-events-none translate-x-10 opacity-0 duration-200"
          }`}
        >
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
            <Sparkles size={13} /> New here?
          </span>
          <h2 className="mt-4 font-display text-3xl font-semibold leading-tight text-white">Never miss a move on your stocks.</h2>
          <ul className="mt-6 space-y-3">
            {PERKS.map((perk) => (
              <li key={perk.text} className="flex items-center gap-3 text-sm text-white/90">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/15">
                  <perk.icon size={16} />
                </span>
                {perk.text}
              </li>
            ))}
          </ul>
          <button
            type="button"
            tabIndex={showSignupPitch ? 0 : -1}
            onClick={() => onSwitch("signup")}
            className="group mt-8 inline-flex w-fit items-center gap-2 rounded-xl border border-white/40 px-5 py-2.5 font-medium text-white transition hover:bg-white hover:text-indigo-700"
          >
            Create a free account <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
          </button>
        </div>

        {/* for returning users (panel sits on the left, over the login form) */}
        <div
          className={`absolute inset-0 flex flex-col justify-center p-10 transition-all ${
            showSignupPitch ? "pointer-events-none -translate-x-10 opacity-0 duration-200" : "translate-x-0 opacity-100 delay-300 duration-500"
          }`}
        >
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
            <BellRing size={13} /> Already following stocks?
          </span>
          <h2 className="mt-4 font-display text-3xl font-semibold leading-tight text-white">Your stocks are waiting.</h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/85">
            Log in to pick up where you left off: your followed stocks and the latest news on each of them.
          </p>
          <button
            type="button"
            tabIndex={showSignupPitch ? -1 : 0}
            onClick={() => onSwitch("login")}
            className="group mt-8 inline-flex w-fit items-center gap-2 rounded-xl border border-white/40 px-5 py-2.5 font-medium text-white transition hover:bg-white hover:text-indigo-700"
          >
            Log in instead <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Small screens: a two-option switch with a sliding pill. */
function ModeSwitch({ mode, onSwitch }) {
  return (
    <div className="relative grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.04] p-1 text-sm font-medium md:hidden">
      <span
        aria-hidden="true"
        className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-gradient-to-r from-indigo-500 to-violet-500 shadow-lg shadow-indigo-500/30 transition-transform duration-300 ${
          mode === "signup" ? "translate-x-full" : "translate-x-0"
        }`}
      />
      {[
        ["login", "Log in"],
        ["signup", "Sign up"],
      ].map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={mode === value}
          onClick={() => onSwitch(value)}
          className={`relative z-10 rounded-lg py-2 transition-colors ${mode === value ? "text-white" : "text-slate-400 hover:text-white"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default function AuthPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { isLoggedIn, signIn } = useAuth();
  const mode = params.get("mode") === "signup" ? "signup" : "login";
  const next = safeNext(params.get("next"));
  const follow = params.get("follow");

  useEffect(() => {
    document.title = mode === "signup" ? "Create your account · Stocks" : "Log in · Stocks";
  }, [mode]);

  const switchTo = (value) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set("mode", value);
        return p;
      },
      { replace: true }
    );

  // After login/sign-up: bring along this browser's watchlist (and the stock that sent
  // the user here), then save the session and go back to where they came from.
  const onSuccess = async (session, { isNew }) => {
    let user = session.user;
    const bring = [...watchlistStore.getSnapshot(), ...(follow ? [{ symbol: follow }] : [])];
    if (bring.length) {
      try {
        user = { ...user, followedStocks: await api.importStocks(bring, session.token) };
      } catch {
        /* not fatal: they can follow again */
      }
    }
    signIn({ token: session.token, user });
    showSuccess(isNew ? `Welcome, ${firstName(user.name)}! Your account is ready.` : `Welcome back, ${firstName(user.name)}!`);
    navigate(next, { replace: true });
  };

  if (isLoggedIn) return <Navigate to={next} replace />;

  const formClass = (active, fromLeft) =>
    `col-start-1 row-start-1 p-6 transition-all duration-500 sm:p-10 ${
      active
        ? "translate-x-0 opacity-100"
        : `pointer-events-none opacity-0 ${fromLeft ? "-translate-x-8" : "translate-x-8"} md:translate-x-0`
    }`;

  return (
    <>
      <AppHeader hideAlertsCta />
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl flex-col justify-center px-4 py-8 sm:py-12">
        {follow && (
          <p className="mb-4 flex items-center justify-center gap-2 text-center text-sm text-slate-300">
            <BellRing size={15} className="text-indigo-300" />
            Log in or sign up to follow <span className="font-semibold text-white">{follow.replace(/\.(NS|BO)$/, "")}</span>
          </p>
        )}
        <div className="card relative animate-fade-up overflow-hidden">
          <div className="p-4 pb-0 md:hidden">
            <ModeSwitch mode={mode} onSwitch={switchTo} />
          </div>
          <div className="relative grid md:min-h-[640px] md:grid-cols-2">
            <section className={formClass(mode === "login", true)} inert={mode !== "login"}>
              <LoginForm active={mode === "login"} onSuccess={onSuccess} />
            </section>
            <section className={`${formClass(mode === "signup", false)} md:col-start-2`} inert={mode !== "signup"}>
              <SignupForm active={mode === "signup"} onSuccess={onSuccess} />
            </section>
            <SlidingPanel mode={mode} onSwitch={switchTo} />
          </div>
        </div>
        <p className="mt-5 text-center text-xs text-slate-500">
          You can keep reading news and using the AI insights without an account.
        </p>
      </main>
    </>
  );
}
