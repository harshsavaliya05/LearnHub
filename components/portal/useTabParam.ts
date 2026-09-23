"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Tab/filter state that survives hard refresh: value lives in the URL query
 * string (`?key=value`), so Back button, reload and shared links all land on
 * the same tab. Selecting the fallback removes the key (clean URLs).
 */
export function useTabParam(key: string, fallback: string): [string, (value: string) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const value = searchParams.get(key) ?? fallback;

  const setValue = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (!next || next === fallback) params.delete(key);
      else params.set(key, next);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams, key, fallback],
  );

  return [value, setValue];
}
