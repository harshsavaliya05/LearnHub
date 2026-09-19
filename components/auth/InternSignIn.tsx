"use client";

import { signInWithGitHub } from "@/lib/supabase/auth";

import { GitHubIcon, SpinnerIcon } from "./icons";

type InternSignInProps = {
  loading: boolean;
  disabled: boolean;
  onStateChange: (state: { loading: boolean; error: string | null }) => void;
};

/**
 * Intern section: description + green Primer primary "Continue with GitHub"
 * button wired to Supabase GitHub OAuth. The click redirects away to GitHub,
 * so `loading` only reflects the brief handoff window.
 */
export function InternSignIn({ loading, disabled, onStateChange }: InternSignInProps) {
  const handleClick = async () => {
    if (loading || disabled) return;
    onStateChange({ loading: true, error: null });

    const result = await signInWithGitHub();

    // OAuth redirects the browser away on success; reaching here with
    // `ok: false` means the handoff itself failed.
    if (!result.ok) {
      onStateChange({ loading: false, error: result.message });
    }
  };

  return (
    <section aria-labelledby="intern-heading" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="intern-heading" className="text-sm font-semibold text-[#f0f6fc]">
          Intern
        </h2>
        <span className="primer-label primer-label-green">GITHUB SSO</span>
      </div>

      <p className="text-sm leading-6 text-[#8b949e]">
        Access your courses, training, assignments and projects.
      </p>

      <button
        type="button"
        onClick={handleClick}
        disabled={loading || disabled}
        aria-busy={loading}
        className="btn-primer-primary"
      >
        {loading ? (
          <SpinnerIcon className="h-4 w-4 animate-spin" />
        ) : (
          <GitHubIcon className="h-4 w-4" />
        )}
        {loading ? "Connecting to GitHub…" : "Continue with GitHub"}
      </button>
    </section>
  );
}