import { redirect } from "next/navigation";

import { AuthClient, type LoginStatus } from "@/components/auth/AuthClient";
import { ContributionGrid } from "@/components/login/ContributionGrid";
import { SiteHeader } from "@/components/login/SiteHeader";
import { TerminalCard } from "@/components/login/TerminalCard";
import { Background3D } from "@/components/three/Background3D";
import { getUserRole } from "@/lib/supabase/roles";
import { getServerUser } from "@/lib/supabase/server";

type HomeProps = {
  searchParams: Promise<{ status?: string; error?: string }>;
};

/**
 * LearnHub login page (server): GitHub-dark hero with the sign-in card,
 * flanked by authentic developer artifacts (terminal transcript +
 * contribution grid). Reads the session snapshot and the OAuth handoff, then
 * hands both to the client-side auth orchestrator.
 */
export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;

  const status: LoginStatus =
    params.status === "signed_in" || params.status === "auth_error" ? params.status : null;
  const errorCode = typeof params.error === "string" ? params.error : null;

  const initialUser = await getServerUser();

  // Signed-in visitors never stay on the login page: deterministic
  // server-side routing (no client fetch race). HR → dashboard, rest → dashboard.
  if (initialUser) {
    const role = await getUserRole();
    redirect(role === "hr" ? "/admin/dashboard" : "/dashboard");
  }

  return (
    <div className="t-page relative flex min-h-dvh flex-col overflow-x-clip">
      {/*
        Ambient 3D layer (WebGL with CSS fallback), kept quiet under Primer
        surfaces. Dark theme only — hidden in light mode. Clicks on empty
        areas reach it for the ripple effect; the header, card and footer
        sit above it.
      */}
      <div aria-hidden="true" className="bg3d-layer absolute inset-0 opacity-60">
        <Background3D />
      </div>

      <SiteHeader />

      <main className="relative z-10 mx-auto w-full max-w-[1280px] flex-1 px-4 py-12 sm:px-6 lg:py-20">
        <div className="grid items-start gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          {/* Hero copy */}
          <div className="flex min-w-0 flex-col gap-4">
            <p className="t-kicker text-xs font-semibold tracking-[0.14em] uppercase">
              Technology internship platform
            </p>
            <h1 className="t-text max-w-xl text-4xl leading-[1.05] font-extrabold tracking-[-0.03em] sm:text-5xl">
              Learn. Build. Grow.
            </h1>
            <p className="t-muted max-w-xl text-base leading-7 sm:text-lg sm:leading-8">
              Courses, training, assignments and projects — one place where interns
              ship real software and teams follow every step.
            </p>
          </div>

          {/* Sign-in card: right column on desktop, directly under the headline on mobile */}
          <div className="flex w-full min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:max-w-md lg:justify-self-end">
            <AuthClient initialUser={initialUser} status={status} errorCode={errorCode} />
          </div>

          {/* Developer artifacts: under the copy on desktop, below the card on mobile */}
          <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-2">
            <TerminalCard />
            <ContributionGrid />
          </div>
        </div>
      </main>

      <footer className="t-page relative z-10 border-t t-border-muted">
        <div className="t-faint mx-auto flex w-full max-w-[1280px] flex-col gap-1 px-4 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} LearnHub</p>
          <p>Learn. Build. Grow.</p>
        </div>
      </footer>
    </div>
  );
}