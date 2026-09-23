"use client";

import Link from "next/link";

import type { SignedInUser } from "@/lib/supabase/auth";

import { LearnHubMark, SpinnerIcon } from "./icons";

type SessionBarProps = {
  user: SignedInUser;
  /** Resolved via `/api/role`; portal button waits for it so interns never see admin. */
  role: "hr" | "intern" | null;
  signingOut: boolean;
  signOutError: string | null;
  onSignOut: () => void;
};

/**
 * Signed-in panel: Primer success flash with sign-out plus ONE role-based
 * portal button (interns → courses, HR → admin). Redirecting… while resolving.
 */
export function SessionBar({ user, role, signingOut, signOutError, onSignOut }: SessionBarProps) {
  return (
    <div role="status" className="flash flash-success">
      <div className="flex flex-col gap-3">
      <div className="flex w-full items-center gap-3">
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.avatarUrl}
            alt=""
            width={32}
            height={32}
            className="h-8 w-8 shrink-0 rounded-full border t-border object-cover"
          />
        ) : (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--lh-acc)]">
            <LearnHubMark className="h-5 w-5 text-white" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="t-text truncate text-sm font-semibold">
            Signed in{user.name ? ` as ${user.name}` : ""}
          </p>
          {user.email ? <p className="t-muted truncate text-xs">{user.email}</p> : null}
          {signOutError ? (
            <p role="alert" className="t-red mt-1 text-sm leading-5">
              {signOutError}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onSignOut}
          disabled={signingOut}
          aria-busy={signingOut}
          className="btn-mini w-auto"
        >
          {signingOut ? <SpinnerIcon className="h-3.5 w-3.5 animate-spin" /> : null}
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
        </div>
        <div className="flex gap-2">
          {role === "hr" ? (
            <Link href="/admin" className="btn-primer-primary flex-1 !h-9 text-[13px]">
              Open HR admin →
            </Link>
          ) : role === "intern" ? (
            <Link href="/courses" className="btn-primer-primary flex-1 !h-9 text-[13px]">
              Continue learning →
            </Link>
          ) : (
            <span className="t-faint flex h-9 flex-1 items-center justify-center text-xs">
              Redirecting…
            </span>
          )}
        </div>
      </div>
    </div>
  );
}