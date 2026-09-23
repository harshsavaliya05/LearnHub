"use client";

import { useCallback, useEffect, useState } from "react";

function readFromUrl(key: string, fallback: string): string {
  try {
    if (typeof window === "undefined") return fallback;
    return new URL(window.location.href).searchParams.get(key) ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * Tab/filter state that survives hard refresh WITHOUT any server roundtrip:
 * value lives in local state (instant switch) and mirrors to the URL query
 * string via history.replaceState, so reload, Back button and shared links
 * all land on the same tab. Selecting the fallback removes the key.
 */
export function useTabParam(key: string, fallback: string): [string, (value: string) => void] {
  const [value, setValueState] = useState<string>(() => readFromUrl(key, fallback));

  // Re-sync after mount + on Back/Forward navigation.
  useEffect(() => {
    const sync = () => setValueState(readFromUrl(key, fallback));
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [key, fallback]);

  const setValue = useCallback(
    (next: string) => {
      setValueState(next);
      try {
        const url = new URL(window.location.href);
        if (!next || next === fallback) url.searchParams.delete(key);
        else url.searchParams.set(key, next);
        const qs = url.searchParams.toString();
        window.history.replaceState(null, "", url.pathname + (qs ? `?${qs}` : "") + url.hash);
      } catch {
        /* private mode / odd URLs — state still updates */
      }
    },
    [key, fallback],
  );

  return [value, setValue];
}
