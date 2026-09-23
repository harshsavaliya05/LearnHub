"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/client";
import { DialogPortal } from "@/components/portal/DialogPortal";

import { ScreenViewer } from "./ScreenViewer";

type OnlineIntern = {
  user_id: string;
  name: string;
  screen_live: boolean;
};

/**
 * HR monitoring board — screen sharing ONLY (no activity/idle tracking).
 * Online interns come from socket presence: whoever has LearnHub open
 * appears here instantly, no database, no polling. Offline interns
 * simply don't appear.
 */
export function MonitoringBoard() {
  const [online, setOnline] = useState<OnlineIntern[]>([]);
  const [watching, setWatching] = useState<OnlineIntern | null>(null);
  const [nudged, setNudged] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const supabase = createClient();
    let channel: RealtimeChannel | null = null;

    const sync = () => {
      if (!channel) return;
      const state = channel.presenceState<OnlineIntern>();
      const seen = new Map<string, OnlineIntern>();
      for (const presences of Object.values(state)) {
        for (const p of presences as OnlineIntern[]) {
          if (!p?.user_id) continue;
          const prev = seen.get(p.user_id);
          if (!prev || (!prev.screen_live && p.screen_live)) seen.set(p.user_id, p);
        }
      }
      setOnline([...seen.values()].sort((a, b) => a.name.localeCompare(b.name)));
    };

    channel = supabase
      .channel("monitoring")
      .on("presence", { event: "sync" }, sync)
      .on("presence", { event: "join" }, sync)
      .on("presence", { event: "leave" }, sync)
      .subscribe((s) => {
        if (s === "SUBSCRIBED") sync();
      });

    return () => {
      const ch = channel;
      channel = null;
      if (ch) void supabase.removeChannel(ch);
    };
  }, []);

  const nudge = (row: OnlineIntern) => {
    if (nudged[row.user_id]) return;
    setNudged((m) => ({ ...m, [row.user_id]: true }));
    window.setTimeout(() => setNudged((m) => ({ ...m, [row.user_id]: false })), 30000);
    try {
      const supabase = createClient();
      const channel = supabase.channel(`screen:${row.user_id}`);
      channel.subscribe((s) => {
        if (s === "SUBSCRIBED") {
          void channel
            .send({
              type: "broadcast",
              event: "signal",
              payload: { kind: "share-request", from: "hr" },
            })
            .then(() => {
              window.setTimeout(() => void supabase.removeChannel(channel), 2000);
            });
        }
      });
    } catch {
      /* realtime down: HR can ask in person */
    }
  };

  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">Monitoring</h1>
            <p className="t-muted mt-1 text-sm">
              Live screens only — view-only, no recording. Offline interns don&apos;t appear here.
            </p>
          </div>
          <span className="att-pill att-pill-green shrink-0">
            <span className="dot" /> {online.length} online
          </span>
        </div>

        {online.length === 0 ? (
          <div className="t-card rounded-xl border t-border p-8 text-center">
            <p className="t-text text-sm font-semibold">No one online</p>
            <p className="t-muted mt-1 text-sm">
              Interns appear here with live status as soon as they open LearnHub.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {online.map((r) => {
              const requested = !!nudged[r.user_id];
              return (
                <div key={r.user_id} className="t-card flex flex-col gap-3 rounded-xl border t-border p-4">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full avatar-3d bg-[var(--gh-active)] text-sm font-extrabold t-text"
                    >
                      {(r.name ?? "I").trim().charAt(0).toUpperCase()}
                    </span>
                    <p className="t-text min-w-0 flex-1 truncate text-sm font-bold">{r.name}</p>
                    {r.screen_live ? (
                      <span className="att-pill att-pill-green shrink-0 !text-[11px]">
                        <span className="dot" /> LIVE
                      </span>
                    ) : (
                      <span className="att-pill att-pill-amber shrink-0 !text-[11px]">
                        <span className="dot" /> Online
                      </span>
                    )}
                  </div>

                  <div className="mt-auto flex flex-wrap gap-2">
                    {r.screen_live ? (
                      <button
                        type="button"
                        onClick={() => setWatching(r)}
                        className="btn-primer-primary flex-1"
                      >
                        Watch Live
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => nudge(r)}
                        disabled={requested}
                        className="btn-primer-secondary flex-1 disabled:opacity-60"
                      >
                        {requested ? "Requested ✓" : "Request Screen"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {watching ? (
        <DialogPortal>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${watching.name} live screen`}
            className="admin-dialog admin-dialog-backdrop"
            onClick={() => setWatching(null)}
          >
            <div
              className="admin-dialog-shell"
              style={{ maxWidth: 960 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="admin-dialog-body">
                <div className="mb-3 flex items-start justify-between gap-4">
                  <div>
                    <p className="admin-dialog-kicker">Monitoring · Live screen</p>
                    <h2 className="admin-dialog-title">{watching.name}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWatching(null)}
                    aria-label="Close viewer"
                    className="admin-dialog-close"
                  >
                    ×
                  </button>
                </div>
                <ScreenViewer
                  key={watching.user_id}
                  internId={watching.user_id}
                  name={watching.name}
                />
              </div>
            </div>
          </div>
        </DialogPortal>
      ) : null}
    </>
  );
}
