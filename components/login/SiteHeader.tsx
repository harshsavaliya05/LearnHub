import { LearnHubMark } from "@/components/auth/icons";
import { ThemeToggle } from "@/components/portal/ThemeToggle";

/**
 * Slim marketing nav: black bar, brand mark + wordmark, honest
 * "Secure sign-in" indicator. No decorative links to pages that don't exist.
 */
export function SiteHeader() {
  return (
    <header className="relative z-10 border-b border-[#21262d] bg-black">
      <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#f0f6fc]">
            <LearnHubMark className="h-5 w-5 text-black" />
          </span>
          <span className="text-base font-semibold tracking-tight text-white">LearnHub</span>
          <span className="primer-label mt-0.5 hidden sm:inline-flex">INTERNSHIPS</span>
        </div>
        <div className="flex items-center gap-3">
          <p className="hidden items-center gap-1.5 text-xs text-[#8b949e] sm:flex">
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-3.5 w-3.5 text-[#3fb950]"
          >
            <path d="M8 1.5 3.2 3.2v4.1c0 3 2.1 5.3 4.8 6.2 2.7-.9 4.8-3.2 4.8-6.2V3.2L8 1.5Z" />
            <path d="m5.8 7.8 1.6 1.6 2.8-3" />
          </svg>
          Secure sign-in · Supabase Auth
          </p>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}