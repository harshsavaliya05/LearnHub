export type NavItem = {
  href: string;
  label: string;
};

/**
 * Portal navigation (single source of truth).
 * Naya page jodna ho to yahan ek line add karo + `app/` me route banao —
 * sidebar, mobile nav aur active-state apne aap aa jayega.
 */
export const adminNav: NavItem[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/courses", label: "Courses" },
];

export const internNav: NavItem[] = [{ href: "/courses", label: "Courses" }];
