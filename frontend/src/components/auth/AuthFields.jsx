import { useState } from "react";
import { Check, CircleAlert, Eye, EyeOff, LoaderCircle, Lock, X } from "lucide-react";
import { PASSWORD_RULES } from "../../lib/authRules";

/** A labelled input with an icon, an inline error and an optional hint. */
export function Field({ id, label, icon: Icon, error, hint, right, optional, inputRef, ...inputProps }) {
  const described = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between text-sm font-medium text-slate-300">
        {label}
        {optional && <span className="text-xs font-normal text-slate-500">Optional</span>}
      </label>
      <div
        className={`flex items-center gap-2.5 rounded-xl border bg-white/[0.04] px-3 transition focus-within:bg-white/[0.06] ${
          error ? "border-rose-400/60 focus-within:border-rose-400" : "border-white/10 focus-within:border-indigo-400/70"
        }`}
      >
        {Icon && <Icon size={16} className="shrink-0 text-slate-500" aria-hidden="true" />}
        <input
          id={id}
          ref={inputRef}
          aria-invalid={Boolean(error)}
          aria-describedby={described}
          className="h-11 w-full min-w-0 bg-transparent text-[15px] text-white outline-none focus-visible:ring-0"
          {...inputProps}
        />
        {right}
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1 text-xs text-rose-300">
          <CircleAlert size={13} className="mt-px shrink-0" /> {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate-500">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function PasswordField(props) {
  const [visible, setVisible] = useState(false);
  return (
    <Field
      {...props}
      icon={Lock}
      type={visible ? "text" : "password"}
      right={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="-mr-1 rounded-md p-1.5 text-slate-500 transition hover:bg-white/10 hover:text-white"
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      }
    />
  );
}

const STRENGTH = [
  { label: "Too weak", bar: "bg-rose-400", text: "text-rose-300" },
  { label: "Too weak", bar: "bg-rose-400", text: "text-rose-300" },
  { label: "Weak", bar: "bg-orange-400", text: "text-orange-300" },
  { label: "Getting there", bar: "bg-amber-400", text: "text-amber-300" },
  { label: "Almost", bar: "bg-lime-400", text: "text-lime-300" },
  { label: "Strong", bar: "bg-emerald-400", text: "text-emerald-300" },
];

/** Live checklist + strength bar under the sign-up password. */
export function PasswordChecklist({ password }) {
  const passed = PASSWORD_RULES.filter((r) => r.test(password)).length;
  const level = STRENGTH[passed];
  return (
    <div className="mt-3 rounded-xl border border-white/[0.06] bg-black/20 p-3" aria-live="polite">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1">
          {PASSWORD_RULES.map((r, i) => (
            <span key={r.id} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i < passed ? level.bar : "bg-white/10"}`} />
          ))}
        </div>
        <span className={`w-24 text-right text-xs font-medium ${password ? level.text : "text-slate-500"}`}>
          {password ? level.label : "Not set"}
        </span>
      </div>
      <ul className="mt-2.5 grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-2">
        {PASSWORD_RULES.map((r) => {
          const ok = r.test(password);
          return (
            <li key={r.id} className={`flex items-center gap-1.5 text-xs transition-colors ${ok ? "text-emerald-300" : "text-slate-400"}`}>
              {ok ? <Check size={13} className="shrink-0" /> : <X size={13} className="shrink-0 text-slate-600" />}
              {r.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function SubmitButton({ busy, children, busyText }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="group relative inline-flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 font-medium text-white shadow-lg shadow-indigo-500/25 transition hover:shadow-indigo-500/40 disabled:cursor-wait disabled:opacity-80"
    >
      <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
      {busy && <LoaderCircle size={17} className="animate-spin" />}
      <span className="relative">{busy ? busyText : children}</span>
    </button>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/[0.08] px-3 py-2.5 text-sm text-rose-200">
      <CircleAlert size={16} className="mt-0.5 shrink-0" /> {message}
    </p>
  );
}
