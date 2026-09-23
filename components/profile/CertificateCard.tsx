import type { CSSProperties, ReactNode } from "react";

import { CERTIFICATE_COMPANIES } from "@/lib/supabase/certificates";
import type { CertificateRow } from "@/lib/supabase/profiles";

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Classy award card: gold medallion with embossed star, serif title,
 * mono ID, company + range row, issued/signed sub-row, action slot.
 */
export function CertificateCard({
  c,
  actions,
}: {
  c: CertificateRow;
  actions?: ReactNode;
}) {
  const co = CERTIFICATE_COMPANIES[c.company] ?? CERTIFICATE_COMPANIES.adis;
  const range =
    c.date_from && c.date_to
      ? `${formatDate(c.date_from)} – ${formatDate(c.date_to)}`
      : c.date_to
        ? formatDate(c.date_to)
        : "";

  return (
    <div className="cert-card">
      <span className="cert-seal2" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2.2l2.8 6.1 6.7.8-4.9 4.6 1.3 6.6-5.9-3.2-5.9 3.2 1.3-6.6L2.5 9.1l6.7-.8L12 2.2Z" />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="cert-card-title">{c.course_name}</p>
        <p className="cert-card-id">ID {c.certificate_id}</p>
        <div className="cert-card-meta">
          <span
            className="cert-card-co"
            style={{ "--co": co.accent } as CSSProperties}
          >
            {co.name}
          </span>
          {range ? <span>{range}</span> : null}
        </div>
        {c.completion_date || c.signed_by ? (
          <p className="cert-card-sub">
            {c.completion_date ? <span>Issued {formatDate(c.completion_date)}</span> : null}
            {c.signed_by ? <span>Signed · {c.signed_by}</span> : null}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
