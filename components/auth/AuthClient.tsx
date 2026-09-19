"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  getCurrentUser,
  signOut,
  type SignedInUser,
} from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { ServerUser } from "@/lib/supabase/server";

import { AuthAlert } from "./AuthAlert";
import { AuthCard } from "./AuthCard";
import { HrSignInForm } from "./HrSignInForm";
import { InternSignIn } from "./InternSignIn";
import { SessionBar } from "./SessionBar";

export type LoginStatus = "signed_in" | "auth_error" | null;

type AuthClientProps = {
  /** Server snapshot of the session (from cookies) at render time. */
  initialUser: ServerUser | null;
  /** Handoff state from the OAuth callback route (`?status=…`). */
  status: LoginStatus;
  /** Machine-readable callback failure (`?error=…`). */
  errorCode: string | null;
};

type PendingAction = "github" | "hr" | null;

/**
 * Client orchestrator for the login page: owns loading/error/session state,
 * renders the glass card with both sign-in sections, and bridges the
 * server-rendered session snapshot with live client-side auth events.
 */
export function AuthClient({ initialUser, status, errorCode }: AuthClientProps) {
  const router = useRouter();

  const [user, setUser] = useState<SignedInUser | null>(
    initialUser
      ? { email: initialUser.email, name: initialUser.name, avatarUrl: initialUser.avatarUrl }
      : null,
  );
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [error, setError] = useState<string | null>(() => mapCallbackError(status, errorCode));
  const [notice, setNotice] = useState<string | null>(() =>
    status === "signed_in" && !errorCode ? "Signed in successfully. Welcome to LearnHub." : null,
  );
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [role, setRole] = useState<"hr" | "intern" | null>(null);
  // Set on sign-out so the redirect effect below never fires mid-signout.
  const signedOutRef = useRef(false);

  // NEXT_PUBLIC_ values are inlined at build time, so this is identical on
  // the server and the client — safe to read during render.
  const supabaseConfigured = isSupabaseConfigured();

  // Signed-in visitors don't stay on the login page: bounce to the role
  // portal (intern → /courses, HR → /admin/courses). Covers fresh OAuth
  // landings (?status=signed_in) and already-signed-in visits. Redirects
  // only on an explicit role — never on a failed fetch (one retry first).
  const fetchRole = useCallback(async (retry: boolean): Promise<"hr" | "intern" | null> => {
    const attempt = async (): Promise<"hr" | "intern" | null> => {
      try {
        const res = await fetch("/api/role");
        const data: { role?: string } | null = res.ok ? await res.json() : null;
        if (data?.role === "hr" || data?.role === "intern") return data.role;
      } catch {
        // fall through to retry below
      }
      return null;
    };
    const first = await attempt();
    if (first) return first;
    if (retry) {
      await new Promise((r) => setTimeout(r, 1500));
      return attempt();
    }
    return null;
  }, []);

  useEffect(() => {
    const signedIn = initialUser ?? user;
    if (!signedIn || signedOutRef.current) return;
    let cancelled = false;
    void fetchRole(true).then((next) => {
      if (cancelled || signedOutRef.current || !next) return;
      setRole((prev) => (prev === next ? prev : next));
        router.push(next === "hr" ? "/admin" : "/courses");
      });
    return () => {
      cancelled = true;
    };
  }, [user, initialUser, router, fetchRole]);

  // Keep the client in sync with the live session (covers client-side
  // sign-ins/outs that the server snapshot can't see yet).
  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createClient();

    void getCurrentUser().then((current) => {
      setUser((previous) => {
        if (previous?.email === current?.email) return previous;
        return current;
      });
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") {
        signedOutRef.current = false;
        setError(null);
        setNotice("Signed in successfully. Welcome to LearnHub.");
        // Instant UI (no router.refresh() — the portal push below renders
        // fresh anyway, saving a full server roundtrip).
        void getCurrentUser().then((current) => {
          if (current) setUser(current);
        });
        // Role-based landing (explicit roles only — never default to intern).
        void fetchRole(true).then((next) => {
          if (!next || signedOutRef.current) return;
          setRole((prev) => (prev === next ? prev : next));
          router.push(next === "hr" ? "/admin" : "/courses");
        });
      } else if (event === "SIGNED_OUT") {
        signedOutRef.current = true;
        setUser(null);
        setRole(null);
        setNotice("You've been signed out.");
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router, fetchRole]);

  const handleAuthState = (action: Exclude<PendingAction, null>) => (state: {
    loading: boolean;
    error: string | null;
  }) => {
    setPendingAction(state.loading ? action : null);
    setError(state.error);
    // No router.refresh() here — the SIGNED_IN subscription above updates the
    // UI instantly and pushes to the portal (saves a full server render).
    if (!state.loading && !state.error) {
      setNotice(null);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(null);

    const result = await signOut();
    if (!result.ok) {
      setSignOutError(result.message);
    } else {
      signedOutRef.current = true;
      setUser(null);
      setRole(null);
      setNotice("You've been signed out.");
      router.refresh();
    }
    setSigningOut(false);
  };

  const busy = pendingAction !== null;

  return (
    <AuthCard>
      {user ? (
        <SessionBar
          user={user}
          role={role}
          signingOut={signingOut}
          signOutError={signOutError}
          onSignOut={handleSignOut}
        />
      ) : null}

      {error ? <AuthAlert variant="error" message={error} /> : null}
      {!error && notice ? <AuthAlert variant="success" message={notice} /> : null}
      {!supabaseConfigured && !error ? (
        <AuthAlert
          variant="info"
          message="Sign-in is unavailable right now — Supabase credentials aren't configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local (see .env.example) to enable login."
        />
      ) : null}

      <InternSignIn
        loading={pendingAction === "github"}
        disabled={busy}
        onStateChange={handleAuthState("github")}
      />

      <div aria-hidden="true" className="flex items-center gap-3">
        <span className="t-border-muted h-px flex-1 border-t" />
        <span className="t-faint text-xs font-medium tracking-wider uppercase">
          or continue with
        </span>
        <span className="t-border-muted h-px flex-1 border-t" />
      </div>

      <HrSignInForm
        loading={pendingAction === "hr"}
        disabled={busy}
        onStateChange={handleAuthState("hr")}
      />
    </AuthCard>
  );
}

/** Translates the OAuth callback's `?status=&error=` handoff into UI copy. */
function mapCallbackError(status: LoginStatus, errorCode: string | null): string | null {
  if (status !== "auth_error") return null;
  if (errorCode === "missing_config") {
    return "Sign-in is unavailable right now — Supabase credentials aren't configured on the server. Please try again later.";
  }
  if (errorCode === "missing_code") {
    return "The GitHub sign-in didn't return an authorization code. Please try again.";
  }
  if (errorCode === "exchange_failed") {
    return "The GitHub sign-in couldn't be completed. This usually means the session exchange failed or was cancelled. Please try again.";
  }
  return "The sign-in didn't complete. Please try again.";
}