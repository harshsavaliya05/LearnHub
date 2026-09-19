import type { ReactNode } from "react";

/**
 * Primer dark-feature-card shell for sign-in: flat `#161b22` surface, 1px
 * `#30363d` border, 12px radius, no glassmorphism.
 */
export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="w-full rounded-xl border border-[#30363d] bg-[#161b22]">
      <div className="flex flex-col gap-5 p-6 sm:p-8">
        {/* Heading */}
        <div className="flex flex-col gap-1.5 text-center">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#f0f6fc]">
            Welcome to LearnHub
          </h1>
          <p className="text-sm text-[#8b949e]">Choose how you want to continue</p>
        </div>

        {children}

        <p className="text-center text-xs leading-5 text-[#6e7681]">
          Protected by Supabase Auth. Interns sign in with GitHub; HR and admin staff
          use their work email.
        </p>
      </div>
    </div>
  );
}