import {
  CERTIFICATE_COMPANIES,
} from "@/lib/supabase/certificates";
import type { CertificateView as CertificateViewRow } from "@/lib/supabase/profiles";

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatRange(from: string | null, to: string | null): string | null {
  if (from && to) return `${formatDate(from)} – ${formatDate(to)}`;
  if (to) return formatDate(to);
  if (from) return `since ${formatDate(from)}`;
  return null;
}

/**
 * Printable completion certificate (A4 landscape). Company letterhead theme
 * switches by `company`: Adis Technologies (blue) / Peacock Tech (teal).
 * Download = browser print → Save as PDF (exact colors preserved).
 */
export function CertificateView({ cert }: { cert: CertificateViewRow }) {
  const company = CERTIFICATE_COMPANIES[cert.company] ?? CERTIFICATE_COMPANIES.adis;
  const range = formatRange(cert.date_from, cert.date_to);

  return (
    <div
      className="cert-sheet"
      style={{ "--cert-accent": company.accent } as React.CSSProperties}
      role="document"
      aria-label={`Certificate for ${cert.intern_name}`}
    >
      <div className="cert-inner">
        <span className="cert-corner tl" aria-hidden="true" />
        <span className="cert-corner tr" aria-hidden="true" />
        <span className="cert-corner bl" aria-hidden="true" />
        <span className="cert-corner br" aria-hidden="true" />

        <p className="cert-company">{company.name}</p>
        <p className="cert-tagline">{company.tagline}</p>
        <div className="cert-rule" aria-hidden="true">
          <span />
          <i>◆</i>
          <span />
        </div>

        <h1 className="cert-title">Certificate of Completion</h1>
        <p className="cert-presented">Proudly presented to</p>
        <p className="cert-name">{cert.intern_name}</p>

        <p className="cert-body">
          for successfully completing the internship training in
        </p>
        <p className="cert-tech">{cert.course_name}</p>
        {range ? (
          <p className="cert-body">
            from <strong>{range}</strong>
          </p>
        ) : null}

        <div className="cert-foot">
          <div className="cert-meta">
            <p className="cert-meta-value">{cert.certificate_id}</p>
            <p className="cert-meta-label">Certificate ID</p>
            <p className="cert-meta-value cert-meta-value-sm">
              Issued {formatDate(cert.completion_date)}
            </p>
          </div>

          <div className="cert-seal" aria-hidden="true">
            <span>{company.name.trim()[0]}</span>
          </div>

          <div className="cert-sign">
            <p className="cert-signature">{cert.signed_by ?? "Authorized Signatory"}</p>
            <p className="cert-meta-label">Authorized Signatory · {company.name}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
