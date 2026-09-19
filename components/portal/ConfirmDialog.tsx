"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Shared "Are you sure?" confirmation popup (liquid-glass admin style).
 * Used before every destructive action site-wide: course / chapter / topic /
 * quiz / assignment / material deletes.
 *
 * Portaled to document.body: glass cards use backdrop-filter + overflow
 * hidden, which traps position:fixed children inside the card. The portal
 * keeps the popup fullscreen-centered everywhere.
 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Delete",
  busy = false,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  useEffect(() => {
    if (!mounted) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mounted]);

  if (!mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="admin-dialog admin-dialog-backdrop"
      onClick={() => !busy && onCancel()}
    >
      <div className="admin-dialog-shell" onClick={(e) => e.stopPropagation()}>
        <div className="admin-dialog-body">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="admin-dialog-kicker">Confirm · Are you sure?</p>
              <h2 className="admin-dialog-title">{title}</h2>
              <p className="admin-dialog-subtitle">{message}</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => !busy && onCancel()}
              aria-label="Close dialog"
              className="admin-dialog-close"
            >
              ×
            </button>
          </div>
          <div className="admin-dialog-actions">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="btn-primer-secondary flex-1"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="t-red flex h-11 flex-1 items-center justify-center rounded-xl border border-[rgba(248,81,73,0.5)] bg-[rgba(248,81,73,0.15)] text-sm font-semibold disabled:opacity-60"
            >
              {busy ? "Working…" : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
