"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSyncExternalStore } from "react";

import type { NavItem } from "./nav";
import { ProfileMenu } from "./ProfileMenu";
import { ThemeCustomizer } from "./ThemeCustomizer";
import { ThemeToggle } from "./ThemeToggle";
import { getServerSnapshot, getSnapshot, setNav, subscribe } from "./themeStore";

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
  /** Unread-count pills keyed by nav href (e.g. { "/doubts": "3" }). */
  badges?: Record<string, string>;
  children: ReactNode;
};

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Premium stroke icons for the icon rail (18px, currentColor). */
function NavIcon({ label, className = "h-[18px] w-[18px]" }: { label: string; className?: string }) {
  const p: Record<string, ReactNode> = {
    overview: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    leaderboard: (
      <>
        <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
        <path d="M8 5H4.5a0 0 0 0 0 0 0c0 3 1.5 5 3.5 5.5M16 5h3.5c0 3-1.5 5-3.5 5.5" />
        <path d="M12 13v4m-3 4h6m-6 0 1-4m4 4-1-4" />
      </>
    ),
    interns: (
      <>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 19c.6-3 2.8-4.7 5.5-4.7s4.9 1.7 5.5 4.7" />
        <circle cx="17" cy="9" r="2.4" />
        <path d="M16.5 14.6c2.2.3 3.6 1.8 4 4.4" />
      </>
    ),
    monitoring: (
      <>
        <path d="M3 12h4l2.5-6 4 12L16 12h5" />
      </>
    ),
    submissions: (
      <>
        <path d="M5 4h11l3 3v13H5V4Z" />
        <path d="M16 4v4h4" />
        <path d="m10 14 1.8 1.8L15.5 12" />
      </>
    ),
    doubts: (
      <>
        <path d="M4 6.5A3.5 3.5 0 0 1 7.5 3h9A3.5 3.5 0 0 1 20 6.5v7a3.5 3.5 0 0 1-3.5 3.5H12l-4.5 3.5v-3.5H7.5A3.5 3.5 0 0 1 4 13.5v-7Z" />
        <path d="M9.5 9.5h5" />
      </>
    ),
    courses: (
      <>
        <path d="M12 6.5C10 4.8 7.2 4.5 4 5v13c3.2-.5 6-.2 8 1.5 2-1.7 4.8-2 8-1.5V5c-3.2-.5-6-.2-8 1.5Z" />
        <path d="M12 6.5v13" />
      </>
    ),
    attendance: (
      <>
        <rect x="4" y="5.5" width="16" height="15" rx="2.5" />
        <path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4" />
        <path d="m10.5 15 1.8 1.8 3.2-3.6" />
      </>
    ),
    announcements: (
      <>
        <path d="M4 10v4h3l7 4V6l-7 4H4Z" />
        <path d="M17 9.5a4 4 0 0 1 0 5M19.5 7.5a7 7 0 0 1 0 9" />
      </>
    ),
    meetings: (
      <>
        <rect x="2.5" y="6" width="13" height="12" rx="2.5" />
        <path d="m15.5 10.5 6-3.5v10l-6-3.5" />
      </>
    ),
    "daily tasks": (
      <>
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <path d="m8.5 12.2 2.4 2.4 4.6-5.4" />
      </>
    ),
    dashboard: (
      <>
        <path d="M4 15a8 8 0 1 1 16 0" />
        <path d="m12 15 3.5-4.5" />
        <path d="M4 19h16" />
      </>
    ),
  };
  const key = label.toLowerCase();
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {p[key] ?? p.overview}
    </svg>
  );
}

function RailToggleIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <rect x="3.5" y="4" width="17" height="16" rx="2.5" />
      <path d="M9.5 4v16" />
      <path d={collapsed ? "m13.5 10 2 2-2 2" : "m15.5 10-2 2 2 2"} />
    </svg>
  );
}

function NavBadge({ count, label }: { count: string; label: string }) {
  return (
    <span
      aria-label={`${count} unread in ${label}`}
      className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#f85149] px-1.5 text-[10px] font-extrabold text-white tabular-nums"
    >
      {count}
    </span>
  );
}

/**
 * Instant hover tooltip for the collapsed icon rail. The native `title`
 * attribute takes ~1s to appear, so we render our own label in a portal
 * (escapes the sidebar's `overflow-x-hidden`) positioned next to the icon.
 */
function useRailTip() {
  const [pos, setPos] = useState<{ x: number; y: number; below?: boolean } | null>(null);
  return {
    pos,
    hide: () => setPos(null),
    show: (el: HTMLElement, below = false) => {
      const r = el.getBoundingClientRect();
      setPos(
        below
          ? { x: r.left + r.width / 2, y: r.bottom + 10, below: true }
          : { x: r.right + 10, y: r.top + r.height / 2 },
      );
    },
  };
}

function RailTip({ label, anchor }: { label: string; anchor: { x: number; y: number; below?: boolean } | null }) {
  if (!anchor) return null;
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      aria-hidden="true"
      className={`rail-tip-float${anchor.below ? " rail-tip-float-below" : ""}`}
      style={{ left: anchor.x, top: anchor.y }}
    >
      {label}
    </div>,
    document.body,
  );
}

function SidebarLink({
  item,
  pathname,
  badges,
  collapsed,
}: {
  item: NavItem;
  pathname: string;
  badges?: Record<string, string>;
  collapsed: boolean;
}) {
  const active = isActive(pathname, item.href);
  const badge = badges?.[item.href];
  const tip = useRailTip();
  return (
    <Link
      href={item.href}
      prefetch
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? item.label : undefined}
      onMouseEnter={(e) => {
        if (collapsed) tip.show(e.currentTarget);
      }}
      onMouseLeave={tip.hide}
      onFocus={(e) => {
        if (collapsed) tip.show(e.currentTarget);
      }}
      onBlur={tip.hide}
      onClick={tip.hide}
      className={`rail-link relative flex min-h-11 items-center gap-2.5 rounded-xl py-2 text-sm transition-all duration-200 ${collapsed ? "justify-center px-0" : "px-3"
        } ${active ? "t-navlink-active rail-active" : "t-navlink"}`}
    >
      {collapsed && active ? <span aria-hidden="true" className="rail-glow" /> : null}
      <NavIcon label={item.label} />
      {collapsed ? null : (
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
      )}
      {badge ? (
        collapsed ? (
          <span aria-label={`${badge} unread in ${item.label}`} className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#f85149] shadow-[0_0_6px_#f85149]" />
        ) : (
          <NavBadge count={badge} label={item.label} />
        )
      ) : null}
      <RailTip label={item.label} anchor={collapsed ? tip.pos : null} />
    </Link>
  );
}

/**
 * Collapsed-rail version of an expandable group: centered icon button with an
 * instant hover tooltip (no native `title` delay).
 */
function CollapsedGroupTip({
  label,
  highlighted,
  selfActive,
  childActive,
  href,
  onExpand,
}: {
  label: string;
  highlighted: boolean;
  selfActive: boolean;
  childActive: boolean;
  href: string;
  onExpand: () => void;
}) {
  const tip = useRailTip();
  return (
    <Link
      href={href}
      prefetch
      onClick={() => {
        tip.hide();
        onExpand();
      }}
      aria-label={label}
      aria-current={selfActive && !childActive ? "page" : undefined}
      onMouseEnter={(e) => tip.show(e.currentTarget)}
      onMouseLeave={tip.hide}
      onFocus={(e) => tip.show(e.currentTarget)}
      onBlur={tip.hide}
      className={`rail-link relative flex min-h-11 items-center justify-center rounded-xl py-2 text-sm transition-all duration-200 ${highlighted ? "t-navlink-active rail-active" : "t-navlink"
        }`}
    >
      {highlighted ? <span aria-hidden="true" className="rail-glow" /> : null}
      <NavIcon label={label} />
      <span aria-hidden="true" className="absolute right-1 bottom-1 flex gap-0.5">
        <i className="h-1 w-1 rounded-full bg-current opacity-60" />
        <i className="h-1 w-1 rounded-full bg-current opacity-60" />
        <i className="h-1 w-1 rounded-full bg-current opacity-60" />
      </span>
      <RailTip label={label} anchor={tip.pos} />
    </Link>
  );
}

/**
 * Expandable sidebar group (e.g. Interns → Monitoring, Submissions).
 * Parent row links to its own page; the chevron toggles the submenu.
 * Auto-opens when a child route is active.
 */
function SidebarGroup({
  item,
  pathname,
  badges,
  collapsed,
  onExpand,
}: {
  item: NavItem;
  pathname: string;
  badges?: Record<string, string>;
  collapsed: boolean;
  onExpand: () => void;
}) {
  const kids = item.children ?? [];
  const childActive = kids.some((c) => isActive(pathname, c.href));
  const selfActive = isActive(pathname, item.href);
  const [open, setOpen] = useState(childActive);
  const highlighted = childActive || selfActive;

  // Collapsed rail: icon button navigates to the parent and expands the
  // sidebar so the submenu becomes visible.
  if (collapsed) {
    return (
      <CollapsedGroupTip label={item.label} highlighted={highlighted} selfActive={selfActive} childActive={childActive} href={item.href} onExpand={onExpand} />
    );
  }

  return (
    <div className={`side-group flex flex-col${highlighted ? " side-group-hi" : ""}`}>
      <div
        className={`side-parent flex min-h-11 items-center gap-2 rounded-xl py-2 pr-2 pl-3 text-sm transition-colors ${highlighted ? "t-navlink-active side-parent-hi" : "t-navlink"
          }`}
      >
        <Link
          href={item.href}
          prefetch
          aria-current={selfActive && !childActive ? "page" : undefined}
          className="flex min-w-0 flex-1 items-center gap-2.5"
        >
          <NavIcon label={item.label} />
          <span className="truncate">{item.label}</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={`${open ? "Collapse" : "Expand"} ${item.label} submenu`}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md t-hover-bg"
        >
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={`side-chev${open ? " open" : ""}`}
          >
            <path d="m6 4 4 4-4 4" />
          </svg>
        </button>
      </div>
      {open ? (
        <div className={`side-kids mt-0.5 ml-4 flex flex-col gap-1 border-l t-border-muted pl-2${childActive ? " side-kids-live" : ""}`}>
          {kids.map((k) => {
            const active = isActive(pathname, k.href);
            const badge = badges?.[k.href];
            return (
              <Link
                key={k.href}
                href={k.href}
                prefetch
                aria-current={active ? "page" : undefined}
                className={`flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-1.5 text-[13px] transition-colors ${active ? "t-navlink-active side-kid-active" : "t-navlink"
                  }`}
              >
                <NavIcon label={k.label} className="h-4 w-4" />
                <span className="truncate">{k.label}</span>
                {badge ? <NavBadge count={badge} label={k.label} /> : null}
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function MobileLink({
  item,
  pathname,
  badges,
}: {
  item: NavItem;
  pathname: string;
  badges?: Record<string, string>;
}) {
  const active = isActive(pathname, item.href);
  const badge = badges?.[item.href];
  return (
    <Link
      href={item.href}
      prefetch
      aria-current={active ? "page" : undefined}
      className={`flex shrink-0 items-center gap-1.5 rounded-md px-3 py-2 text-sm whitespace-nowrap ${active ? "t-navlink-active" : "t-navlink"
        }`}
    >
      {item.label}
      {badge ? <NavBadge count={badge} label={item.label} /> : null}
    </Link>
  );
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
  badges,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  // Icon rail by default; expands to icon+text on toggle. Synced through the
  // theme store so the Theme Customizer drawer drives the same state.
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const collapsed = snap.nav === "rail";
  const toggleTip = useRailTip();
  const toggleLabel = collapsed ? "Expand" : "Collapse";

  return (
    <div className="t-page min-h-dvh lg:flex">
      {/* Desktop sidebar: icon rail <-> full panel */}
      <aside
        className={`t-page sticky top-0 hidden h-dvh shrink-0 flex-col border-r t-border-muted transition-[width] duration-300 ease-[cubic-bezier(0.2,0.8,0.25,1)] lg:flex ${collapsed ? "w-[76px]" : "w-64"
          }`}
      >
        <div
          className={`flex items-center gap-2.5 border-b t-border-muted ${collapsed ? "flex-col py-4" : "h-16 px-5"
            }`}
        >
          <span className="rail-logo flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#f0f6fc] text-sm font-extrabold text-black">
            L
          </span>
          <span
            className={`t-text text-base font-semibold tracking-tight whitespace-nowrap transition-all duration-200 ${collapsed ? "w-0 overflow-hidden opacity-0" : "w-auto opacity-100"
              }`}
          >
            LearnHub
          </span>
          <span
            className={`${badgeClassName} mt-0.5 whitespace-nowrap transition-all duration-200 ${collapsed ? "hidden" : ""
              }`}
          >
            {badge}
          </span>
          {!collapsed && <span className="flex-1" />}
          <button
            type="button"
            onClick={() => {
              toggleTip.hide();
              setNav(collapsed ? "expanded" : "rail");
            }}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar to icons"}
            onMouseEnter={(e) => toggleTip.show(e.currentTarget, !collapsed)}
            onMouseLeave={toggleTip.hide}
            onFocus={(e) => toggleTip.show(e.currentTarget, !collapsed)}
            onBlur={toggleTip.hide}
            className="rail-toggle flex h-8 w-8 shrink-0 items-center justify-center rounded-lg t-hover-bg t-muted"
          >
            <RailToggleIcon collapsed={collapsed} />
          </button>
          <RailTip label={toggleLabel} anchor={toggleTip.pos} />
        </div>

        <nav aria-label="Portal" className={`flex flex-1 flex-col gap-1.5 overflow-y-auto overflow-x-hidden ${collapsed ? "p-2.5" : "p-3"}`}>
          {nav.map((item) =>
            item.children ? (
              <SidebarGroup
                key={item.href}
                item={item}
                pathname={pathname}
                badges={badges}
                collapsed={collapsed}
                onExpand={() => setNav("expanded")}
              />
            ) : (
              <SidebarLink key={item.href} item={item} pathname={pathname} badges={badges} collapsed={collapsed} />
            ),
          )}
        </nav>

        <div
          className={`flex border-t t-border-muted ${collapsed ? "flex-col items-center gap-2.5 p-2.5" : "items-center gap-2 p-3"
            }`}
        >
          <div className={collapsed ? "" : "min-w-0 flex-1"}>
            <ProfileMenu
              email={email}
              displayName={displayName}
              avatarUrl={avatarUrl}
              profileHref={profileHref}
              compact={collapsed}
              placement="above"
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
                placement="below"
              />
            </div>
          </div>
          <nav
            aria-label="Portal"
            className="flex gap-1 overflow-x-auto border-t t-border-muted px-3 py-2"
          >
            {nav.map((item) =>
              item.children ? (
                <Fragment key={item.href}>
                  <MobileLink item={item} pathname={pathname} badges={badges} />
                  {item.children.map((k) => (
                    <MobileLink key={k.href} item={k} pathname={pathname} badges={badges} />
                  ))}
                </Fragment>
              ) : (
                <MobileLink key={item.href} item={item} pathname={pathname} badges={badges} />
              ),
            )}
          </nav>
        </header>

        <main className="portal-main mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 lg:py-10">
          {children}
        </main>
      </div>
      <ThemeCustomizer />
    </div>
  );
}
