"use client";

import { useRouter } from "next/navigation";

/** Screen-only toolbar above the printable certificate (hidden in print). */
export function CertificateToolbar({ backHref }: { backHref: string }) {
  const router = useRouter();
  return (
    <div className="cert-toolbar no-print">
      <button
        type="button"
        onClick={() => router.push(backHref)}
        className="att-pill-btn"
      >
        ← Back
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        className="btn-primer-primary !w-auto px-5"
      >
        ⬇ Download PDF
      </button>
      <span className="t-faint text-xs">
        In the print dialog choose “Save as PDF”, Landscape.
      </span>
    </div>
  );
}
