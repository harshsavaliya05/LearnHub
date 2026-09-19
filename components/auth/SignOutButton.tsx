"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { signOut } from "@/lib/supabase/auth";

import { SpinnerIcon } from "./icons";

/** Small header sign-out button for the admin / courses portals. */
export function SignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const handle = async () => {
    if (busy) return;
    setBusy(true);
    await signOut();
    setBusy(false);
    router.push("/");
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={handle}
      disabled={busy}
      className="btn-mini w-full"
    >
      {busy ? <SpinnerIcon className="h-3.5 w-3.5 animate-spin" /> : null}
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
