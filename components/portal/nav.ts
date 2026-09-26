export type NavItem = {
  href: string;
  label: string;
  /** Optional submenu (e.g. Interns → Monitoring, Submissions). */
  children?: NavItem[];
};

/**
 * Portal navigation (single source of truth).
 * To add a new page, add one line here + create the route in `app/` — the
 * sidebar, mobile nav and active state are all automatic.
 */
export const adminNav: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin", label: "Overview" },
  { href: "/leaderboard", label: "Leaderboard" },
  {
    href: "/admin/interns",
    label: "Interns",
    children: [
      { href: "/admin/monitoring", label: "Monitoring" },
      { href: "/admin/submissions", label: "Submissions" },
      { href: "/admin/doubts", label: "Doubts" },
    ],
  },
  { href: "/admin/courses", label: "Courses" },
  { href: "/admin/attendance", label: "Attendance" },
  { href: "/admin/daily-tasks", label: "Daily Tasks" },
  { href: "/admin/announcements", label: "Announcements" },
  { href: "/admin/meetings", label: "Meetings" },
];

export const internNav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/courses", label: "Courses" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/doubts", label: "Doubts" },
  { href: "/attendance", label: "Attendance" },
  { href: "/daily-tasks", label: "Daily Tasks" },
  { href: "/announcements", label: "Announcements" },
  { href: "/submissions", label: "Submissions" },
  { href: "/meetings", label: "Meetings" },
];
