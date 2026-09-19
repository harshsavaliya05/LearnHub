import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { createClient } from "@/lib/supabase/server";

/**
 * Intern shell: every `/courses/*` route needs a signed-in session.
 * Signed-out visitors bounce to `/`. Role check is intentionally absent —
 * both interns and HR can read (writes stay blocked by RLS + no admin UI).
 */
export default async function CoursesLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  return (
    <div className="min-h-dvh bg-[#0d1117]">
      <header className="border-b border-[#21262d] bg-black">
        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/courses" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#f0f6fc] text-sm font-extrabold text-black">
              L
            </span>
            <span className="text-base font-semibold tracking-tight text-white">LearnHub</span>
            <span className="primer-label mt-0.5 hidden sm:inline-flex">LEARN</span>
          </Link>
          <Link
            href="/"
            className="text-xs font-semibold text-[#58a6ff] hover:underline"
          >
            Account
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1280px] px-4 py-10 sm:px-6">{children}</main>
    </div>
  );
}
