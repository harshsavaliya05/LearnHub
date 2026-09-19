import type { ReactNode } from "react";

/**
 * Primer dark-feature-card shell for sign-in: flat `#161b22` surface, 1px
 * `#30363d` border, 12px radius, no glassmorphism.
 */
export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="t-card w-full rounded-xl border t-border">
      <div className="flex flex-col gap-5 p-6 sm:p-8">
        {/* Heading */}
        <div className="flex flex-col gap-1.5 text-center">
          <h1 className="t-text text-2xl font-bold tracking-[-0.02em]">
            Welcome to LearnHub
          </h1>
          <p className="t-muted text-sm">Choose how you want to continue</p>
        </div>

        {children}

        <p className="t-faint text-center text-xs leading-5">
          Protected by Supabase Auth. Interns sign in with GitHub; HR and admin staff
          use their work email.
        </p>
      </div>
    </div>
  );
}