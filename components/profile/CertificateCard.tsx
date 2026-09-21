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
 * Classy award card: gold seal medallion, serif title, mono ID,
 * company pill + date range + signer, action slot (View / Revoke…).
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
      <span className="cert-card-seal" aria-hidden="true">
        ✓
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
          <span>Issued {formatDate(c.completion_date)}</span>
          {c.signed_by ? <span>Signed · {c.signed_by}</span> : null}
        </div>
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
