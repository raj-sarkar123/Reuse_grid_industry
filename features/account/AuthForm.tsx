"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useForm, type UseFormReturn } from "react-hook-form";
import Link from "next/link";
import { StatePanel } from "@/components/StatePanel";
import { Eye, EyeOff, Lock, Mail, UserRound } from "lucide-react";
import { messages, schemas, type Mode, type Failure } from "./validation";
const labels = {
  fullName: "Full name",
  email: "Business email",
  password: "Password",
  confirm: "Confirm password",
};
type Field = keyof typeof labels;
type Values = Record<Field, string> & { terms: boolean; remember: boolean };
const submit = {
  signup: "Register",
  login: "Login",
  forgot: "Send reset link",
  reset: "Update password",
  resend: "Resend verification email",
};
function Input({
  name,
  mode,
  form,
}: {
  name: Field;
  mode: Mode;
  form: UseFormReturn<Values>;
}) {
  const [show, setShow] = useState(false);
  const secret = name === "password" || name === "confirm";
  const Icon = secret ? Lock : name === "email" ? Mail : UserRound;
  const label =
    name === "password" && mode === "reset"
      ? "New password"
      : name === "email" && mode === "login"
        ? "Email"
        : labels[name];
  const error = form.formState.errors[name]?.message;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-label-md">
        {label}
      </label>
      <div className="relative flex items-center">
        <Icon
          className="absolute left-3.5 text-text-muted pointer-events-none"
          size={16}
        />
        <input
          id={name}
          required
          {...form.register(name)}
          aria-invalid={!!error}
          aria-describedby={error ? name + "-error" : undefined}
          type={
            secret && !show ? "password" : name === "email" ? "email" : "text"
          }
          autoComplete={
            secret
              ? mode === "login"
                ? "current-password"
                : "new-password"
              : name === "email"
                ? "email"
                : "name"
          }
          placeholder={
            name === "email"
              ? "procurement@bharatsteelworks.in"
              : name === "fullName"
                ? "Your full name"
                : name === "confirm"
                  ? "Repeat your password"
                  : "Enter your password"
          }
          className="w-full rounded border border-border-strong bg-surface-card pl-10 pr-10 py-2.5 text-body-md text-on-surface placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary"
        />
        {secret && (
          <button
            type="button"
            aria-label={(show ? "Hide " : "Show ") + label.toLowerCase()}
            aria-pressed={show}
            onClick={() => setShow(!show)}
            className="absolute right-1 p-2 text-text-secondary"
          >
            {show ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        )}
      </div>
      {name === "password" && mode !== "login" && (
        <span className="text-body-sm text-text-secondary">
          Use 12 to 128 characters.
        </span>
      )}
      {error && (
        <span
          role="alert"
          id={name + "-error"}
          className="text-body-sm text-error"
        >
          {error}
        </span>
      )}
    </div>
  );
}
export default function AuthForm({ mode }: { mode: Mode }) {
  const params = useSearchParams();
  const form = useForm<Values>();
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = form;
  const lock = useRef(false);
  const [error, setFailure] = useState<Failure | null>(
    params.get("status") === "expired" ? "AUTH_CALLBACK_FAILED" : null,
  );
  const [success, setSuccess] = useState(
    params.get("status") === "reset"
      ? "Password updated. Sign in with your new password."
      : "",
  );
  const [retry, setRetry] = useState(0);
  const [deadline, setDeadline] = useState(0);
  const [leaving, leave] = useState(false);
  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const remaining = Math.max(0,Math.ceil((deadline-Date.now())/1000));
      setRetry(remaining);
      if (!remaining) setDeadline(0);
    };
    const timer = setInterval(tick,1000);
    document.addEventListener("visibilitychange",tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange",tick);
    };
  }, [deadline]);
  async function send(values: Values) {
    if (lock.current || retry) return;
    clearErrors();
    setFailure(null);
    setSuccess("");
    setRetry(0);
    const result = schemas[mode].safeParse({
      ...values,
      next: params.get("next") ?? undefined,
    });
    if (!result.success) {
      const seen = new Set<string>();
      for (const issue of result.error.issues) {
        const name = String(issue.path[0]) as keyof Values;
        if (!seen.has(name))
          setError(
            name,
            { message: issue.message },
            { shouldFocus: !seen.size },
          );
        seen.add(name);
      }
      return;
    }
    lock.current = true;
    try {
      const response = await fetch("/api/auth/" + mode, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.data),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      const delay = Math.max(Number(response.headers.get("Retry-After")) || 0,
        Number(response.headers.get("X-Resend-Cooldown")) || 0);
      if (delay > 0) {
        setRetry(delay);
        setDeadline(Date.now()+delay*1000);
      }
      if (!response.ok) {
        setFailure(
          Object.hasOwn(messages, data.error) ? data.error : "UNAVAILABLE",
        );
      } else if (data.next) {
        leave(true);
        window.location.replace(data.next);
        return;
      } else
        setSuccess(
          mode === "forgot"
            ? "If an account matches, check your email and open the reset link in this browser."
            : "If verification is required, check your inbox for a new link.",
        );
    } catch {
      setFailure(mode === "signup" ? "SIGNUP_NETWORK" : "UNAVAILABLE");
    }
    lock.current = false;
  }
  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(send)}
      aria-busy={isSubmitting}
      className="flex flex-col gap-4"
    >
      {mode === "login" && params.get("status") === "session" && (
        <StatePanel title="Sign in again">
          Your session could not be verified. Sign in to return to your
          workspace.
        </StatePanel>
      )}
      {mode === "signup" && <Input name="fullName" mode={mode} form={form} />}
      {mode !== "reset" && <Input name="email" mode={mode} form={form} />}
      {mode !== "forgot" && mode !== "resend" && (
        <Input name="password" mode={mode} form={form} />
      )}
      {(mode === "signup" || mode === "reset") && (
        <Input name="confirm" mode={mode} form={form} />
      )}
      {mode === "login" && (
        <div className="flex flex-wrap gap-2 items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 text-body-sm">
            <input
              type="checkbox"
              {...register("remember")}
              className="rounded-sm border-border-strong text-primary focus:ring-primary"
            />
            Remember me
          </label>
          <Link
            href="/forgot-password"
            className="text-label-md text-primary hover:text-primary-dark"
          >
            Forgot password?
          </Link>
        </div>
      )}
      {mode === "signup" && (
        <div>
          <label className="flex gap-2 items-center text-body-sm">
            <input
              type="checkbox"
              {...register("terms")}
              required
              className="rounded-sm border-border-strong text-primary focus:ring-primary"
            />
            I accept the terms and conditions.
          </label>
          {errors.terms && (
            <span role="alert" className="text-error text-body-sm">
              {errors.terms.message}
            </span>
          )}
        </div>
      )}
      {error && (
        <div role="alert" className="text-body-md text-error">
          {messages[error]}{" "}

          {error === "SIGNUP_CONFLICT" && (
            <Link className="underline" href="/forgot-password">
              Reset password
            </Link>
          )}{" "}
          {error === "EMAIL_NOT_VERIFIED" && (
            <Link href="/verify-email" className="underline">
              Resend verification
            </Link>
          )}{" "}
          {mode === "reset" && (
            <Link href="/forgot-password" className="underline">
              Request another link
            </Link>
          )}
        </div>
      )}
      {success && (
        <p role="status" className="text-body-md text-primary">
          {success}
        </p>
      )}
      {retry > 0 && (
        <p className="text-body-sm text-text-secondary">
          Wait at least {retry} seconds before trying again.
        </p>
      )}
      <button
        type="submit"
        disabled={isSubmitting || retry > 0 || leaving}
        className="w-full mt-2 px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-dark transition-colors text-label-lg disabled:opacity-60"
      >
        {isSubmitting || leaving
          ? "Please wait…"
          : retry > 0
            ? "Retry in " + retry + "s"
            : error && mode === "signup"
              ? "Retry registration"
              : submit[mode]}
      </button>
    </form>
  );
}
