"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { SignOutButton } from "@/components/auth/SignOutButton";

import type { NavItem } from "./nav";

type PortalShellProps = {
  /** Small pill next to the wordmark, e.g. "HR ADMIN" / "LEARN". */
  badge: string;
  badgeClassName?: string;
  nav: NavItem[];
  /** Signed-in user's email for the sidebar footer. */
  email: string | null | undefined;
  children: ReactNode;
};

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * CRM shell for the inside pages (admin + intern): dark sidebar with
 * section nav on desktop, compact top bar + horizontal nav on mobile.
 * GitHub DESIGN.md: flat `#0d1117`/`#161b22` surfaces, 1px `#21262d`
 * keylines, blue active link, pill badge.
 */
export function PortalShell({
  badge,
  badgeClassName = "primer-label primer-label-green",
  nav,
  email,
  children,
}: PortalShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh bg-[#0d1117] lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-[#21262d] bg-[#0d1117] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#21262d] px-5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#f0f6fc] text-sm font-extrabold text-black">
            L
          </span>
          <span className="text-base font-semibold tracking-tight text-white">LearnHub</span>
          <span className={`${badgeClassName} mt-0.5`}>{badge}</span>
        </div>

        <nav aria-label="Portal" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
          {nav.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors ${
                  active
                    ? "bg-[#21262d] font-semibold text-[#f0f6fc]"
                    : "text-[#8b949e] hover:bg-[#21262d] hover:text-[#f0f6fc]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${active ? "bg-[#3fb950]" : "bg-[#3d444d]"}`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col gap-2 border-t border-[#21262d] p-4">
          {email ? (
            <p className="truncate text-xs text-[#6e7681]" title={email}>
              {email}
            </p>
          ) : null}
          <SignOutButton />
        </div>
      </aside>

      {/* Main column */}
      <div className="min-w-0 flex-1">
        {/* Mobile top bar */}
        <header className="border-b border-[#21262d] bg-black lg:hidden">
          <div className="flex h-16 items-center justify-between gap-3 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#f0f6fc] text-sm font-extrabold text-black">
                L
              </span>
              <span className="truncate text-base font-semibold tracking-tight text-white">
                LearnHub
              </span>
              <span className={`${badgeClassName} mt-0.5 hidden sm:inline-flex`}>{badge}</span>
            </div>
            <SignOutButton />
          </div>
          <nav
            aria-label="Portal"
            className="flex gap-1 overflow-x-auto border-t border-[#21262d] px-3 py-2"
          >
            {nav.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`shrink-0 rounded-md px-3 py-2 text-sm whitespace-nowrap ${
                    active
                      ? "bg-[#21262d] font-semibold text-[#f0f6fc]"
                      : "text-[#8b949e] hover:text-[#f0f6fc]"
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
