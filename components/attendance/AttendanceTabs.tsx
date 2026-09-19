"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type TabItem = {
  href: string;
  label: string;
  icon?: string;
};

const INTERN_TABS: TabItem[] = [
  { href: "/attendance", label: "Punch In/Out", icon: "🕒" },
  { href: "/attendance/calendar", label: "Calendar", icon: "📅" },
  { href: "/attendance/stats", label: "My Stats", icon: "📊" },
  { href: "/attendance/leave", label: "Leave", icon: "🏖️" },
  { href: "/attendance/regularize", label: "Missed Punch", icon: "🔧" },
];

const ADMIN_TABS: TabItem[] = [
  { href: "/admin/attendance", label: "Live Board", icon: "📡" },
  { href: "/admin/attendance/register", label: "Monthly Register", icon: "🗂️" },
  { href: "/admin/attendance/leave", label: "Leave Approvals", icon: "✅" },
  { href: "/admin/attendance/regularize", label: "Regularizations", icon: "🔧" },
  { href: "/admin/attendance/settings", label: "Rules", icon: "⚙️" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/attendance" || href === "/admin/attendance") {
    return pathname === href;
  }
  return pathname.startsWith(href);
}

export function AttendanceTabs({ admin = false }: { admin?: boolean }) {
  const pathname = usePathname();
  const tabs = admin ? ADMIN_TABS : INTERN_TABS;

  return (
    <div className="att-tabs w-full max-w-full">
      {tabs.map((tab) => {
        const active = isActive(pathname, tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`att-tab ${active ? "att-tab-active" : ""}`}
          >
            <span aria-hidden="true">{tab.icon}</span>
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}