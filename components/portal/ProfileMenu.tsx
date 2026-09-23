"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { signOut } from "@/lib/supabase/auth";
import { SpinnerIcon } from "@/components/auth/icons";

type ProfileMenuProps = {
  email: string | null | undefined;
  displayName: string | null | undefined;
  avatarUrl: string | null | undefined;
  /** e.g. "/profile" (intern) or "/admin/profile" (HR). */
  profileHref: string;
  /** Compact = avatar icon only (mobile top bar). */
  compact?: boolean;
  /**
   * Where the account menu opens: `"above"` for the desktop sidebar footer
   * (avatar sits at the viewport bottom, so a below-menu would clip
   * off-screen), `"below"` for the mobile top bar.
   */
  placement?: "above" | "below";
};

/**
 * Real-system style profile chip: round avatar (GitHub photo, initial
 * fallback) + name/email, click opens a small menu with Profile + Sign out.
 */
export function ProfileMenu({ email, displayName, avatarUrl, profileHref, compact = false, placement = "above" }: ProfileMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleSignOut = async () => {
    if (busy) return;
    setBusy(true);
    await signOut();
    setBusy(false);
    setOpen(false);
    router.push("/");
    router.refresh();
  };

  const label = displayName?.trim() || (email ? email.split("@")[0] : null) || "Account";
  const initial = (label.trim()[0] ?? "?").toUpperCase();

  return (
    <div ref={wrapRef} className={`pf-wrap${compact ? " pf-compact" : ""}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={email ?? label}
        className="pf-btn"
      >
        <span className={`pf-avatar${avatarUrl ? "" : " avatar-3d"}`}>
          {avatarUrl ? (
            // Plain <img>: avoids next.config remote-pattern changes for GitHub CDNs.
            <img src={avatarUrl} alt="" aria-hidden="true" loading="lazy" />
          ) : (
            <span aria-hidden="true">{initial}</span>
          )}
          <span className="pf-dot" aria-hidden="true" />
        </span>
        {compact ? null : (
          <>
            <span className="pf-meta">
              <span className="pf-name">{label}</span>
              {email ? (
                <span className="pf-email" title={email}>
                  {email}
                </span>
              ) : null}
            </span>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`pf-chev${open ? " open" : ""}`}>
              <path d="m4 6 4 4 4-4" />
            </svg>
          </>
        )}
      </button>

      {open ? (
        <div role="menu" aria-label="Account" className={`pf-pop${placement === "below" ? " pf-pop-below" : ""}`}>
          <div className="pf-head">
            <span className={`pf-avatar pf-avatar-sm${avatarUrl ? "" : " avatar-3d"}`}>
              {avatarUrl ? (
                <img src={avatarUrl} alt="" aria-hidden="true" loading="lazy" />
              ) : (
                <span aria-hidden="true">{initial}</span>
              )}
            </span>
            <span className="pf-meta">
              <span className="pf-name">{label}</span>
              {email ? (
                <span className="pf-email" title={email}>
                  {email}
                </span>
              ) : null}
            </span>
          </div>
          <div className="pf-sep" aria-hidden="true" />
          <Link href={profileHref} prefetch role="menuitem" className="pf-item" onClick={() => setOpen(false)}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4">
              <circle cx="8" cy="5" r="2.6" />
              <path d="M2.8 13.4c.7-2.7 2.8-4 5.2-4s4.5 1.3 5.2 4" />
            </svg>
            View profile
          </Link>
          <button type="button" role="menuitem" onClick={handleSignOut} disabled={busy} className="pf-item pf-danger">
            {busy ? (
              <SpinnerIcon className="h-4 w-4 animate-spin" />
            ) : (
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4">
                <path d="M9.5 3H4.8a1.3 1.3 0 0 0-1.3 1.3v7.4a1.3 1.3 0 0 0 1.3 1.3h4.7M11 5l3 3-3 3M14 8H6.5" />
              </svg>
            )}
            {busy ? "Signing out…" : "Sign out"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
