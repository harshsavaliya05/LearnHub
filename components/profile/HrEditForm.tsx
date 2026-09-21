"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { updateInternByHr, type ProfileRow } from "@/lib/supabase/profiles";

export function HrEditForm({ profile }: { profile: ProfileRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [f, setF] = useState({
    full_name: profile.full_name ?? "",
    phone: profile.phone ?? "",
    location: profile.location ?? "",
    bio: profile.bio ?? "",
  });

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    const res = await updateInternByHr(profile.id, {
      full_name: f.full_name,
      phone: f.phone,
      location: f.location,
      bio: f.bio,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      setOpen(false);
    }, 900);
    router.refresh();
  };

  if (!open) {
    return (
      <div className="flex justify-end">
        <button type="button" onClick={() => setOpen(true)} className="btn-primer-secondary !w-auto px-4">
          Edit Profile
        </button>
      </div>
    );
  }

  const input = "primer-input";
  const field = "admin-dialog-field";
  return (
    <div className="flex flex-col gap-4">
      {error ? <p className="flash flash-error">{error}</p> : null}
      {saved ? <p className="flash flash-success">Saved</p> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={field}>Full name<input className={input} value={f.full_name} onChange={set("full_name")} disabled={busy} /></label>
        <label className={field}>Phone<input className={input} value={f.phone} onChange={set("phone")} disabled={busy} /></label>
        <label className={field}>Location<input className={input} value={f.location} onChange={set("location")} placeholder="City, Country" disabled={busy} /></label>
        <label className={`${field} sm:col-span-2`}>Bio<textarea rows={3} className={input} value={f.bio} onChange={set("bio")} disabled={busy} /></label>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => setOpen(false)} className="btn-primer-secondary flex-1" disabled={busy}>Cancel</button>
        <button type="button" onClick={save} className="btn-primer-primary flex-1" disabled={busy}>{busy ? "Saving…" : "Save Changes"}</button>
      </div>
    </div>
  );
}
