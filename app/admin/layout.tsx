import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { isHr } from "@/lib/supabase/roles";

/**
 * HR-only shell: every `/admin/*` route renders through here.
 * Non-HR / signed-out visitors are bounced to `/` (RLS also blocks
 * writes at the database, so this is defense in depth).
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  if (!(await isHr())) redirect("/");

  return (
    <div className="min-h-dvh bg-[#0d1117]">
      <header className="border-b border-[#21262d] bg-black">
        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#f0f6fc] text-sm font-extrabold text-black">
              L
            </span>
            <span className="text-base font-semibold tracking-tight text-white">LearnHub</span>
            <span className="primer-label primer-label-green mt-0.5 hidden sm:inline-flex">
              HR ADMIN
            </span>
          </div>
          <Link href="/" className="text-xs font-semibold text-[#58a6ff] hover:underline">
            ← Back to sign-in
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1280px] px-4 py-10 sm:px-6">{children}</main>
    </div>
  );
}
