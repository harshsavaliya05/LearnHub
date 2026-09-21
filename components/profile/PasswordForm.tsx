"use client";

import { useState } from "react";

import { updateMyPassword } from "@/lib/supabase/profiles";

export function PasswordForm() {
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const save = async () => {
    setError(null);
    if (pw !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    const res = await updateMyPassword(pw);
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setDone(true);
    setPw("");
    setConfirm("");
    setTimeout(() => setDone(false), 2500);
  };

  return (
    <div className="flex max-w-md flex-col gap-3">
      {error ? <p className="flash flash-error">{error}</p> : null}
      {done ? <p className="flash flash-success">Password updated</p> : null}
      <label className="admin-dialog-field">
        New password
        <input
          type="password"
          className="primer-input"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          placeholder="Minimum 6 characters"
          disabled={busy}
        />
      </label>
      <label className="admin-dialog-field">
        Confirm password
        <input
          type="password"
          className="primer-input"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          disabled={busy}
        />
      </label>
      <button type="button" onClick={save} disabled={busy || !pw} className="btn-primer-primary !w-auto self-start px-6">
        {busy ? "Updating…" : "Change Password"}
      </button>
    </div>
  );
}
