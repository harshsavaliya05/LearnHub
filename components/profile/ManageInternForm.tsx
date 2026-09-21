"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { updateInternByHr, type ProfileRow, type ProfileStatus } from "@/lib/supabase/profiles";
import { PremiumSelect } from "@/components/portal/PremiumSelect";

function Group({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="mg-group">
      <div className="mg-group-head">
        <p className="mg-group-title">{title}</p>
        <p className="mg-group-sub">{sub}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function ManageInternForm({ profile }: { profile: ProfileRow }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const snapshot = {
    full_name: profile.full_name ?? "",
    status: profile.status as ProfileStatus,
    department: profile.department ?? "",
    batch: profile.batch ?? "",
    mentor: profile.mentor ?? "",
    employee_id: profile.employee_id ?? "",
    designation: profile.designation ?? "",
    phone: profile.phone ?? "",
  };
  const [f, setF] = useState(snapshot);

  const dirty = JSON.stringify(f) !== JSON.stringify(snapshot);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    const res = await updateInternByHr(profile.id, {
      full_name: f.full_name,
      status: f.status,
      department: f.department,
      batch: f.batch,
      mentor: f.mentor,
      employee_id: f.employee_id,
      designation: f.designation,
      phone: f.phone,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
    router.refresh();
  };

  const input = "primer-input mg-input";
  const field = "mg-field";
  return (
    <div className="flex flex-col gap-5">
      {error ? <p className="flash flash-error">{error}</p> : null}
      {saved ? <p className="flash flash-success">✓ Intern record updated</p> : null}

      <Group title="Identity" sub="Who this intern is">
        <label className={field}><span>Full name</span><input className={input} value={f.full_name} onChange={set("full_name")} placeholder="Intern name" disabled={busy} /></label>
        <label className={field}><span>Designation</span><input className={input} value={f.designation} onChange={set("designation")} placeholder="Frontend Intern" disabled={busy} /></label>
        <label className={field}><span>Phone</span><input className={input} value={f.phone} onChange={set("phone")} placeholder="+91 …" disabled={busy} /></label>
        <label className={field}><span>Intern / Employee ID</span><input className={input} value={f.employee_id} onChange={set("employee_id")} placeholder="H0001" disabled={busy} /></label>
      </Group>

      <Group title="Program" sub="Placement, batch and reporting">
        <div className={field}><span>Status</span>
          <PremiumSelect label="Status" value={f.status} onChange={(v) => setF((p) => ({ ...p, status: v as ProfileStatus }))} disabled={busy} options={[
            { value: "pending", label: "Pending" },
            { value: "active", label: "Active" },
            { value: "completed", label: "Completed" },
            { value: "inactive", label: "Inactive" },
          ]} />
        </div>
        <label className={field}><span>Department</span><input className={input} value={f.department} onChange={set("department")} placeholder="Engineering" disabled={busy} /></label>
        <label className={field}><span>Batch</span><input className={input} value={f.batch} onChange={set("batch")} placeholder="2026-A" disabled={busy} /></label>
        <label className={field}><span>Mentor</span><input className={input} value={f.mentor} onChange={set("mentor")} placeholder="Mentor name" disabled={busy} /></label>
      </Group>

      <div className="mg-savebar">
        <button type="button" onClick={save} disabled={busy || !dirty} className="btn-primer-primary !w-auto px-6 disabled:opacity-50">
          {busy ? "Saving…" : saved ? "✓ Saved" : "Save Intern Record"}
        </button>
        {dirty && !busy ? (
          <span className="mg-dirty"><span className="dot" /> Unsaved changes</span>
        ) : null}
      </div>
    </div>
  );
}
