"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Renders children into document.body so popups escape transformed /
 * filtered / backdrop-blurred ancestors (which trap `position: fixed`).
 * SSR-safe: renders nothing until mounted on the client.
 */
export function DialogPortal({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;
  return createPortal(children, document.body);
}
