export type NavItem = {
  href: string;
  label: string;
};

/**
 * Portal navigation (single source of truth).
 * To add a new page, add one line here + create the route in `app/` — the
 * sidebar, mobile nav and active state are all automatic.
 */
export const adminNav: NavItem[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/interns", label: "Interns" },
  { href: "/admin/courses", label: "Courses" },
  { href: "/admin/attendance", label: "Attendance" },
  { href: "/admin/submissions", label: "Submissions" },
];

export const internNav: NavItem[] = [
  { href: "/courses", label: "Courses" },
  { href: "/attendance", label: "Attendance" },
];
