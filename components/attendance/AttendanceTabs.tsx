"use client";

import { usePathname } from "next/navigation";

import { SlidingTabs, type SlidingTab } from "@/components/attendance/SlidingTabs";

const INTERN_TABS: SlidingTab[] = [
  { id: "/attendance", href: "/attendance", label: "Punch In/Out", icon: "🕒" },
  { id: "/attendance/calendar", href: "/attendance/calendar", label: "Calendar", icon: "📅" },
  { id: "/attendance/stats", href: "/attendance/stats", label: "My Stats", icon: "📊" },
  { id: "/attendance/leave", href: "/attendance/leave", label: "Leave", icon: "🏖️" },
  { id: "/attendance/regularize", href: "/attendance/regularize", label: "Missed Punch", icon: "🔧" },
];

const ADMIN_TABS: SlidingTab[] = [
  { id: "/admin/attendance", href: "/admin/attendance", label: "Live Board", icon: "📡" },
  { id: "/admin/attendance/register", href: "/admin/attendance/register", label: "Monthly Register", icon: "🗂️" },
  { id: "/admin/attendance/leave", href: "/admin/attendance/leave", label: "Leave Approvals", icon: "✅" },
  { id: "/admin/attendance/regularize", href: "/admin/attendance/regularize", label: "Regularizations", icon: "🔧" },
  { id: "/admin/attendance/settings", href: "/admin/attendance/settings", label: "Rules", icon: "⚙️" },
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
