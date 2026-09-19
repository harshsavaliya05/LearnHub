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
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[#3d444d] bg-[#21262d] px-3 text-xs font-semibold text-[#f0f6fc] transition-colors hover:border-[#8b949e] disabled:opacity-60"
    >
      {busy ? <SpinnerIcon className="h-3.5 w-3.5 animate-spin" /> : null}
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
