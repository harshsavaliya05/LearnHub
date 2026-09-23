"use client";

import { usePathname } from "next/navigation";

import type { ReactNode } from "react";

import { SlidingTabs, type SlidingTab } from "@/components/attendance/SlidingTabs";

/** Premium stroke icons for tabs (16px, currentColor — no emojis). */
function TabIcon({ d, extra }: { d: string; extra?: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
    >
      <path d={d} />
      {extra}
    </svg>
  );
}

const I = {
  punch: <TabIcon d="M12 7v5l3.5 2" extra={<circle cx="12" cy="12" r="8.5" />} />,
  calendar: <TabIcon d="M4 10h16M8 3.5V7M16 3.5V7" extra={<rect x="4" y="6" width="16" height="14" rx="2.5" />} />,
  stats: <TabIcon d="M5 20v-6M11 20V6M17 20v-9M3 20h18" />,
  leave: <TabIcon d="M12 11v7a2 2 0 0 0 4 0" extra={<path d="M12 3.5a7.5 7.5 0 0 1 7.5 7.5h-15A7.5 7.5 0 0 1 12 3.5Z" />} />,
  missed: <TabIcon d="M12 7.5V12M12 16.2v.3" extra={<circle cx="12" cy="12" r="8.5" />} />,
  live: <TabIcon d="M7.6 7.6a6.2 6.2 0 0 0 0 8.8M16.4 7.6a6.2 6.2 0 0 1 0 8.8M4.9 4.9a10.2 10.2 0 0 0 0 14.2M19.1 4.9a10.2 10.2 0 0 1 0 14.2" extra={<circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />} />,
  register: <TabIcon d="M4 4.5h16V9H4zM6.5 9v11h11V9M10 13h4" />,
  approve: <TabIcon d="m8.5 12.2 2.4 2.4 4.6-5.4" extra={<circle cx="12" cy="12" r="8.5" />} />,
  rules: <TabIcon d="M4 7.5h9M17.5 7.5H20M4 16.5h3M11.5 16.5H20" extra={<><circle cx="15" cy="7.5" r="2" /><circle cx="9" cy="16.5" r="2" /></>} />,
};

const INTERN_TABS: SlidingTab[] = [
  { id: "/attendance", href: "/attendance", label: "Punch In/Out", icon: I.punch },
  { id: "/attendance/calendar", href: "/attendance/calendar", label: "Calendar", icon: I.calendar },
  { id: "/attendance/stats", href: "/attendance/stats", label: "My Stats", icon: I.stats },
  { id: "/attendance/leave", href: "/attendance/leave", label: "Leave", icon: I.leave },
  { id: "/attendance/regularize", href: "/attendance/regularize", label: "Missed Punch", icon: I.missed },
];

const ADMIN_TABS: SlidingTab[] = [
  { id: "/admin/attendance", href: "/admin/attendance", label: "Live Board", icon: I.live },
  { id: "/admin/attendance/register", href: "/admin/attendance/register", label: "Monthly Register", icon: I.register },
  { id: "/admin/attendance/leave", href: "/admin/attendance/leave", label: "Leave Approvals", icon: I.approve },
  { id: "/admin/attendance/regularize", href: "/admin/attendance/regularize", label: "Regularizations", icon: I.missed },
  { id: "/admin/attendance/settings", href: "/admin/attendance/settings", label: "Rules", icon: I.rules },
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
  const activeId = tabs.find((t) => isActive(pathname, t.href ?? t.id))?.id ?? tabs[0].id;

  return <SlidingTabs tabs={tabs} activeId={activeId} label={admin ? "Attendance sections" : "My attendance"} />;
}
