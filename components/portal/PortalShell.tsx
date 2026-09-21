"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import type { NavItem } from "./nav";
import { ProfileMenu } from "./ProfileMenu";
import { ThemeToggle } from "./ThemeToggle";

type PortalShellProps = {
  /** Small pill next to the wordmark, e.g. "HR ADMIN" / "LEARN". */
  badge: string;
  badgeClassName?: string;
  nav: NavItem[];
  /** Signed-in user's email for the sidebar footer. */
  email: string | null | undefined;
  /** Display name for the profile chip (falls back to email prefix). */
  displayName?: string | null | undefined;
  /** Round avatar image URL (GitHub photo). Initial fallback when empty. */
  avatarUrl?: string | null | undefined;
  /** Where "View profile" in the account menu points. */
  profileHref?: string;
  children: ReactNode;
};

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * CRM shell for the inside pages (admin + intern): sidebar with section nav
 * on desktop, compact top bar + horizontal nav on mobile. Theme-aware
 * (dark/light) via semantic `t-*` utilities; GitHub DESIGN.md density.
 */
export function PortalShell({
  badge,
  badgeClassName = "primer-label primer-label-green",
  nav,
  email,
  displayName,
  avatarUrl,
  profileHref = "/profile",
  children,
}: PortalShellProps) {
  const pathname = usePathname();

  return (
    <div className="t-page min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className="t-page sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r t-border-muted lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b t-border-muted px-5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#f0f6fc] text-sm font-extrabold text-black">
            L
          </span>
          <span className="t-text text-base font-semibold tracking-tight">LearnHub</span>
          <span className={`${badgeClassName} mt-0.5`}>{badge}</span>
        </div>

        <nav aria-label="Portal" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
          {nav.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors ${
                  active ? "t-navlink-active" : "t-navlink"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${active ? "bg-[#3fb950]" : "bg-[var(--gh-border-strong)]"}`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 border-t t-border-muted p-3">
          <div className="min-w-0 flex-1">
            <ProfileMenu
              email={email}
              displayName={displayName}
              avatarUrl={avatarUrl}
              profileHref={profileHref}
            />
          </div>
          <ThemeToggle />
        </div>
      </aside>

      {/* Main column */}
      <div className="min-w-0 flex-1">
        {/* Mobile top bar */}
        <header className="t-page border-b t-border-muted lg:hidden">
          <div className="flex h-16 items-center justify-between gap-3 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#f0f6fc] text-sm font-extrabold text-black">
                L
              </span>
              <span className="t-text truncate text-base font-semibold tracking-tight">
                LearnHub
              </span>
              <span className={`${badgeClassName} mt-0.5 hidden sm:inline-flex`}>{badge}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ThemeToggle />
              <ProfileMenu
                email={email}
                displayName={displayName}
                avatarUrl={avatarUrl}
                profileHref={profileHref}
                compact
              />
            </div>
          </div>
          <nav
            aria-label="Portal"
            className="flex gap-1 overflow-x-auto border-t t-border-muted px-3 py-2"
          >
            {nav.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  aria-current={active ? "page" : undefined}
                  className={`shrink-0 rounded-md px-3 py-2 text-sm whitespace-nowrap ${
                    active ? "t-navlink-active" : "t-navlink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
