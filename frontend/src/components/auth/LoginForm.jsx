import { useEffect, useRef, useState } from "react";
import { Mail } from "lucide-react";
import { api, errorMessage } from "../../api/client";
import { readServerError, validateLogin } from "../../lib/authRules";
import { Field, FormError, PasswordField, SubmitButton } from "./AuthFields";

export default function LoginForm({ active, onSuccess }) {
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const emailRef = useRef(null);

  // focus the first field once this form slides into view
  useEffect(() => {
    if (!active) return undefined;
    const t = setTimeout(() => emailRef.current?.focus({ preventScroll: true }), 350);
    return () => clearTimeout(t);
  }, [active]);

  const set = (key) => (e) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    const found = validateLogin(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const session = await api.login({ email: values.email.trim(), password: values.password });
      await onSuccess(session, { isNew: false });
    } catch (err) {
      const { fields, message } = readServerError(err, errorMessage);
      setErrors(fields);
      setFormError(message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex h-full flex-col justify-center gap-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">Welcome back</h1>
        <p className="mt-1.5 text-sm text-slate-400">Log in to see news for the stocks you follow.</p>
      </div>
      <FormError message={formError} />
      <Field
        id="login-email"
        label="Email"
        icon={Mail}
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        value={values.email}
        onChange={set("email")}
        error={errors.email}
        inputRef={emailRef}
      />
      <PasswordField
        id="login-password"
        label="Password"
        autoComplete="current-password"
        placeholder="Your password"
        value={values.password}
        onChange={set("password")}
        error={errors.password}
      />
      <SubmitButton busy={busy} busyText="Logging in…">
        Log in
      </SubmitButton>
    </form>
  );
}
