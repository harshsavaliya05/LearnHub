"use client";

import { useState, type FormEvent } from "react";

import { signInWithPassword } from "@/lib/supabase/auth";

import { EyeIcon, EyeOffIcon, SpinnerIcon } from "./icons";

type HrSignInFormProps = {
  loading: boolean;
  disabled: boolean;
  onStateChange: (state: { loading: boolean; error: string | null }) => void;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * HR / Admin section: email + password form with show/hide toggle, wired to
 * Supabase email/password sign-in. Primer inputs with blue focus ring;
 * secondary bordered submit to keep the GitHub CTA the single primary.
 */
export function HrSignInForm({ loading, disabled, onStateChange }: HrSignInFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const busy = loading || disabled;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setFieldError("Enter a valid work email address.");
      return;
    }
    if (password.length === 0) {
      setFieldError("Enter your password.");
      return;
    }

    setFieldError(null);
    onStateChange({ loading: true, error: null });

    const result = await signInWithPassword(trimmedEmail, password);
    onStateChange({
      loading: false,
      error: result.ok ? null : result.message,
    });
  };

  return (
    <section aria-labelledby="hr-heading" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="hr-heading" className="text-sm font-semibold text-[#f0f6fc]">
          HR / Admin
        </h2>
        <span className="primer-label primer-label-blue">EMAIL LOGIN</span>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="hr-email" className="text-sm font-semibold text-[#f0f6fc]">
            Work email
          </label>
          <input
            id="hr-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            disabled={busy}
            aria-invalid={fieldError !== null}
            aria-describedby={fieldError ? "hr-field-error" : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              if (fieldError) setFieldError(null);
            }}
            className="primer-input"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="hr-password" className="text-sm font-semibold text-[#f0f6fc]">
            Password
          </label>
          <div className="relative">
            <input
              id="hr-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              disabled={busy}
              aria-invalid={fieldError !== null}
              aria-describedby={fieldError ? "hr-field-error" : undefined}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldError) setFieldError(null);
              }}
              className="primer-input pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              disabled={busy}
              aria-pressed={showPassword}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-[#8b949e] transition-colors hover:bg-[#21262d] hover:text-[#f0f6fc] focus-visible:outline-2 focus-visible:outline-[#58a6ff] disabled:opacity-50"
            >
              {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {fieldError ? (
          <p id="hr-field-error" role="alert" className="text-sm leading-5 text-[#ff7b72]">
            {fieldError}
          </p>
        ) : null}

        <button type="submit" disabled={busy} aria-busy={loading} className="btn-primer-secondary">
          {loading ? <SpinnerIcon className="h-4 w-4 animate-spin" /> : null}
          {loading ? "Signing you in…" : "Sign in as HR / Admin"}
        </button>
      </form>
    </section>
  );
}