import { useEffect, useRef, useState } from "react";
import { Mail, Phone, ShieldCheck, User } from "lucide-react";
import { api, errorMessage } from "../../api/client";
import { normalizePhone, readServerError, validateSignup } from "../../lib/authRules";
import { Field, FormError, PasswordChecklist, PasswordField, SubmitButton } from "./AuthFields";

export default function SignupForm({ active, onSuccess }) {
  const [values, setValues] = useState({ name: "", email: "", phone: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const nameRef = useRef(null);

  useEffect(() => {
    if (!active) return undefined;
    const t = setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 350);
    return () => clearTimeout(t);
  }, [active]);

  const set = (key) => (e) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    const found = validateSignup(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const session = await api.signup({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: normalizePhone(values.phone) || undefined,
        password: values.password,
      });
      await onSuccess(session, { isNew: true });
    } catch (err) {
      const { fields, message } = readServerError(err, errorMessage);
      setErrors(fields);
      setFormError(message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex h-full flex-col justify-center gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">Create your account</h1>
        <p className="mt-1.5 text-sm text-slate-400">Follow stocks and get their news in one place. Free.</p>
      </div>
      <FormError message={formError} />
      <Field
        id="signup-name"
        label="Name"
        icon={User}
        autoComplete="name"
        placeholder="Your name"
        maxLength={50}
        value={values.name}
        onChange={set("name")}
        error={errors.name}
        inputRef={nameRef}
      />
      <Field
        id="signup-email"
        label="Email"
        icon={Mail}
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        value={values.email}
        onChange={set("email")}
        error={errors.email}
      />
      <Field
        id="signup-phone"
        label="Phone"
        optional
        icon={Phone}
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        placeholder="+91 98765 43210"
        value={values.phone}
        onChange={set("phone")}
        error={errors.phone}
        hint="For Telegram alerts (coming soon). Include your country code."
      />
      <div>
        <PasswordField
          id="signup-password"
          label="Password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          maxLength={64}
          value={values.password}
          onChange={set("password")}
          error={errors.password}
        />
        <PasswordChecklist password={values.password} />
      </div>
      <SubmitButton busy={busy} busyText="Creating account…">
        Create account
      </SubmitButton>
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
        <ShieldCheck size={13} /> Passwords are stored hashed, never as plain text.
      </p>
    </form>
  );
}
