import Link from "next/link";

/**
 * Premium back-navigation button (GitHub-style). Replaces the old bare
 * "← ..." text link across every portal page.
 */
export function BackButton({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="btn-primer-secondary inline-flex w-auto items-center gap-1.5 rounded-md px-3 !h-8 text-xs font-semibold"
    >
      <span aria-hidden="true" className="t-accent leading-none">
        ←
      </span>
      {label}
    </Link>
  );
}