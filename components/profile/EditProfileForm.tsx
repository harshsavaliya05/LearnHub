"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { updateMyProfile, type ProfileRow } from "@/lib/supabase/profiles";

const splitList = (v: string) =>
  v.split(",").map((s) => s.trim()).filter(Boolean);

export function EditProfileForm({ profile }: { profile: ProfileRow }) {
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
    skills: (profile.skills ?? []).join(", "),
    learning_goals: profile.learning_goals ?? "",
    preferred_tech: (profile.preferred_tech ?? []).join(", "),
    education: profile.education ?? "",
    college: profile.college ?? "",
    degree: profile.degree ?? "",
    grad_year: profile.grad_year != null ? String(profile.grad_year) : "",
    linkedin_url: profile.linkedin_url ?? "",
    portfolio_url: profile.portfolio_url ?? "",
    resume_url: profile.resume_url ?? "",
    emergency_contact: profile.emergency_contact ?? "",
  });

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  const save = async () => {
    setBusy(true);
    setError(null);
    const res = await updateMyProfile({
      full_name: f.full_name,
      phone: f.phone,
      location: f.location,
      bio: f.bio,
      skills: splitList(f.skills),
      learning_goals: f.learning_goals,
      preferred_tech: splitList(f.preferred_tech),
      education: f.education,
      college: f.college,
      degree: f.degree,
      grad_year: f.grad_year.trim() ? parseInt(f.grad_year, 10) || null : null,
      linkedin_url: f.linkedin_url,
      portfolio_url: f.portfolio_url,
      resume_url: f.resume_url,
      emergency_contact: f.emergency_contact,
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
          Edit Information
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
        <label className={`${field} sm:col-span-2`}>Full name<input className={input} value={f.full_name} onChange={set("full_name")} placeholder="Your full name" disabled={busy} /></label>
        <label className={field}>Phone<input className={input} value={f.phone} onChange={set("phone")} placeholder="+91 …" disabled={busy} /></label>
        <label className={field}>Location<input className={input} value={f.location} onChange={set("location")} placeholder="City, Country" disabled={busy} /></label>
        <label className={`${field} sm:col-span-2`}>Bio / About Me<textarea rows={3} className={input} value={f.bio} onChange={set("bio")} placeholder="A short intro…" disabled={busy} /></label>
        <label className={field}>Skills (comma separated)<input className={input} value={f.skills} onChange={set("skills")} placeholder="JavaScript, React, Python" disabled={busy} /></label>
        <label className={field}>Preferred technologies<input className={input} value={f.preferred_tech} onChange={set("preferred_tech")} placeholder="Next.js, Tailwind" disabled={busy} /></label>
        <label className={`${field} sm:col-span-2`}>Learning goals<textarea rows={2} className={input} value={f.learning_goals} onChange={set("learning_goals")} placeholder="What do you want to achieve?" disabled={busy} /></label>
        <label className={field}>Education<input className={input} value={f.education} onChange={set("education")} placeholder="B.Tech" disabled={busy} /></label>
        <label className={field}>College / University<input className={input} value={f.college} onChange={set("college")} placeholder="College name" disabled={busy} /></label>
        <label className={field}>Course / Degree<input className={input} value={f.degree} onChange={set("degree")} placeholder="Computer Science" disabled={busy} /></label>
        <label className={field}>Graduation year<input type="number" min={2000} max={2100} className={input} value={f.grad_year} onChange={set("grad_year")} placeholder="2026" disabled={busy} /></label>
        <label className={field}>LinkedIn URL<input className={input} value={f.linkedin_url} onChange={set("linkedin_url")} placeholder="https://linkedin.com/in/…" disabled={busy} /></label>
        <label className={field}>Portfolio URL<input className={input} value={f.portfolio_url} onChange={set("portfolio_url")} placeholder="https://…" disabled={busy} /></label>
        <label className={field}>Resume link<input className={input} value={f.resume_url} onChange={set("resume_url")} placeholder="Drive / portfolio link" disabled={busy} /></label>
        <label className={field}>Emergency contact<input className={input} value={f.emergency_contact} onChange={set("emergency_contact")} placeholder="Name + phone" disabled={busy} /></label>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => setOpen(false)} className="btn-primer-secondary flex-1" disabled={busy}>Cancel</button>
        <button type="button" onClick={save} className="btn-primer-primary flex-1" disabled={busy}>{busy ? "Saving…" : "Save Changes"}</button>
      </div>
    </div>
  );
}
