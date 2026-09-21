"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { DialogPortal, PremiumSelect } from "@/components/portal";
import {
  CERTIFICATE_COMPANIES,
  CERTIFICATE_SIGNERS,
  type CertificateCompany,
} from "@/lib/supabase/certificates";
import {
  awardCertificate,
  deleteCertificate,
} from "@/lib/supabase/profiles";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * HR certificate generator: company letterhead → intern → date range →
 * technology (live course list) → signing HR → generate. Returns the new
 * certificate id so HR can open the printable PDF straight away.
 */
export function AwardCertButton({
  userId,
  internName,
  courses,
}: {
  userId: string;
  internName: string;
  courses: Array<{ id: string; title: string }>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [company, setCompany] = useState<CertificateCompany>("adis");
  const [tech, setTech] = useState("");
  const [customTech, setCustomTech] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [date, setDate] = useState(today());
  const [signer, setSigner] = useState<string>(CERTIFICATE_SIGNERS[0]);
  const [newId, setNewId] = useState<string | null>(null);

  const technology = tech === "__custom" ? customTech.trim() : tech;

  const award = async () => {
    setBusy(true);
    setError(null);
    const res = await awardCertificate({
      user_id: userId,
      course_name: technology,
      completion_date: date || undefined,
      company,
      date_from: from || undefined,
      date_to: to || undefined,
      signed_by: signer,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setNewId(res.id ?? null);
    router.refresh();
  };

  const close = () => {
    if (busy) return;
    setOpen(false);
    setError(null);
    setNewId(null);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-primer-primary !w-auto px-4">
        + Generate Certificate
      </button>
      {open ? (
        <DialogPortal>
        <div role="dialog" aria-modal="true" aria-label="Generate certificate" className="admin-dialog admin-dialog-backdrop" onClick={close}>
          <div className="admin-dialog-shell" onClick={(e) => e.stopPropagation()}>
            <div className="admin-dialog-body">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="admin-dialog-kicker">CRM · Certificate</p>
                  <h2 className="admin-dialog-title">Generate Certificate</h2>
                  <p className="admin-dialog-subtitle">
                    For <span className="t-text font-bold">{internName}</span> · ID auto-generated per company.
                  </p>
                </div>
                <button type="button" disabled={busy} onClick={close} aria-label="Close dialog" className="admin-dialog-close">×</button>
              </div>
              {error ? <p className="flash flash-error">{error}</p> : null}
              {newId ? (
                <div className="flash flash-success flex flex-wrap items-center justify-between gap-2">
                  <span>Certificate generated.</span>
                  <Link href={`/certificates/${newId}`} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                    View / Download PDF →
                  </Link>
                </div>
              ) : null}

              <div className="admin-dialog-field">
                <span>Company letterhead</span>
                <div className="flex gap-2">
                  {(Object.keys(CERTIFICATE_COMPANIES) as CertificateCompany[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      disabled={busy}
                      onClick={() => setCompany(key)}
                      aria-pressed={company === key}
                      className={`flex-1 rounded-lg border px-3 py-2.5 text-sm font-extrabold transition-colors ${
                        company === key
                          ? "border-[var(--gh-blue-text)] bg-[rgba(88,166,255,0.12)] t-text"
                          : "t-border t-panel t-muted"
                      }`}
                    >
                      {CERTIFICATE_COMPANIES[key].name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="admin-dialog-field">
                <span>Technology</span>
                <PremiumSelect
                  label="Technology"
                  value={tech}
                  onChange={setTech}
                  disabled={busy}
                  options={[
                    { value: "", label: "Select a course…" },
                    ...courses.map((c) => ({ value: c.title, label: c.title })),
                    { value: "__custom", label: "Custom (type below)…" },
                  ]}
                />
              </div>
              {tech === "__custom" ? (
                <label className="admin-dialog-field">
                  Custom technology
                  <input className="primer-input" value={customTech} onChange={(e) => setCustomTech(e.target.value)} placeholder="e.g. Advanced React Patterns" disabled={busy} />
                </label>
              ) : null}

              <div className="grid grid-cols-2 gap-3">
                <label className="admin-dialog-field">
                  From date
                  <input type="date" className="primer-input" value={from} onChange={(e) => setFrom(e.target.value)} disabled={busy} />
                </label>
                <label className="admin-dialog-field">
                  To date
                  <input type="date" className="primer-input" value={to} onChange={(e) => setTo(e.target.value)} min={from || undefined} disabled={busy} />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="admin-dialog-field">
                  Issue date
                  <input type="date" className="primer-input" value={date} onChange={(e) => setDate(e.target.value)} disabled={busy} />
                </label>
                <div className="admin-dialog-field">
                  <span>Signed by (HR)</span>
                  <PremiumSelect
                    label="Signed by (HR)"
                    value={signer}
                    onChange={setSigner}
                    disabled={busy}
                    options={CERTIFICATE_SIGNERS.map((s) => ({ value: s, label: s }))}
                  />
                </div>
              </div>

              <div className="admin-dialog-actions">
                <button type="button" disabled={busy} onClick={close} className="btn-primer-secondary flex-1">Close</button>
                <button type="button" disabled={busy || !technology} onClick={award} className="btn-primer-primary flex-1">{busy ? "Generating…" : "Generate"}</button>
              </div>
            </div>
          </div>
        </div>
        </DialogPortal>
      ) : null}
    </>
  );
}

export function RevokeCertButton({ certId, userId, courseName }: { certId: string; userId: string; courseName: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const revoke = async () => {
    if (!window.confirm(`Revoke certificate for ${courseName}?`)) return;
    setBusy(true);
    await deleteCertificate(certId, userId);
    setBusy(false);
    router.refresh();
  };
  return (
    <button type="button" disabled={busy} onClick={revoke} className="att-pill-btn att-pill-btn-danger">
      Revoke
    </button>
  );
}
