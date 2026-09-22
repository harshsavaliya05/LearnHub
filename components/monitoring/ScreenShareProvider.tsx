"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/client";
import { DialogPortal } from "@/components/portal/DialogPortal";

const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];
const DISMISS_KEY = "lh-share-dismissed";

type SignalPayload = {
  kind: "watch-request" | "offer" | "answer" | "ice" | "bye" | "share-request" | "not-sharing";
  from: string;
  to?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

/**
 * Intern-side screen sharing ONLY (no activity/idle tracking):
 * sign-in share popup, persistent capture, and the WebRTC answer side —
 * HR viewers connect on demand while the stream is up.
 * Online status is socket presence (no database, no polling).
 * Renders nothing for HR.
 */
export function ScreenShareProvider({
  userId,
  displayName,
  enabled,
}: {
  userId: string;
  displayName?: string | null;
  enabled: boolean;
}) {
  const [ask, setAsk] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [nudged, setNudged] = useState(false);
  const [needMonitor, setNeedMonitor] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef(new Map<string, RTCPeerConnection>());
  const presenceRef = useRef<RealtimeChannel | null>(null);
  const shareOnRef = useRef(false);

  const pushPresence = useCallback(() => {
    const ch = presenceRef.current;
    if (!ch) return;
    void ch
      .track({
        user_id: userId,
        name: displayName ?? "Intern",
        screen_live: shareOnRef.current,
      })
      .catch(() => {});
  }, [userId, displayName]);

  const closePc = useCallback((viewer: string) => {
    const pc = pcsRef.current.get(viewer);
    if (pc) {
      try {
        pc.close();
      } catch {
        /* noop */
      }
      pcsRef.current.delete(viewer);
    }
  }, []);

  const stopShare = useCallback(
    (reask: boolean) => {
      pcsRef.current.forEach((_, v) => closePc(v));
      streamRef.current?.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          /* noop */
        }
      });
      streamRef.current = null;
      shareOnRef.current = false;
      setSharing(false);
      setNudged(false);
      pushPresence();
      if (reask) {
        try {
          sessionStorage.removeItem(DISMISS_KEY);
        } catch {
          /* noop */
        }
        setAsk(true);
      }
    },
    [closePc, pushPresence],
  );

  const startShare = useCallback(async (): Promise<boolean> => {
    if (!enabled || streamRef.current) return !!streamRef.current;
    try {
      // Prefer Entire Screen + lock surface switching (Chromium honors the
      // hint; other surfaces are rejected below after capture starts).
      const options = {
        video: { displaySurface: "monitor" },
        audio: false,
        surfaceSwitching: "exclude",
        selfBrowserSurface: "exclude",
      } as DisplayMediaStreamOptions;
      const stream = await navigator.mediaDevices.getDisplayMedia(options);
      const [track] = stream.getVideoTracks();
      // Enforce Entire Screen: Tab/Window picks are stopped immediately.
      const surface = track?.getSettings().displaySurface;
      if (surface && surface !== "monitor") {
        stream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            /* noop */
          }
        });
        setNeedMonitor(true);
        return false;
      }
      setNeedMonitor(false);
      streamRef.current = stream;
      // Intern stopped via browser chrome → ask again (they may re-share).
      track?.addEventListener("ended", () => stopShare(true));
      shareOnRef.current = true;
      setSharing(true);
      setAsk(false);
      setNudged(false);
      try {
        sessionStorage.removeItem(DISMISS_KEY);
      } catch {
        /* noop */
      }
      pushPresence();
      return true;
    } catch {
      return false;
    }
  }, [enabled, stopShare, pushPresence]);

  // Initial ask, once per tab session.
  useEffect(() => {
    if (!enabled) return;
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      /* noop */
    }
    if (!dismissed) setAsk(true);
  }, [enabled]);

  // Socket presence: HR board sees online + screen_live instantly.
  useEffect(() => {
    if (!enabled) return;
    const supabase = createClient();
    const channel = supabase.channel("monitoring", {
      config: { presence: { key: userId } },
    });
    presenceRef.current = channel;
    channel.subscribe(async (s) => {
      if (s === "SUBSCRIBED") pushPresence();
    });
    return () => {
      presenceRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [enabled, userId, pushPresence]);

  // Signaling answer side: HR watch-requests + nudges on screen:{userId}.
  useEffect(() => {
    if (!enabled) return;
    const supabase = createClient();
    const channel = supabase.channel(`screen:${userId}`);

    const send = (payload: SignalPayload) =>
      channel.send({ type: "broadcast", event: "signal", payload });

    channel
      .on("broadcast", { event: "signal" }, async ({ payload }) => {
        const msg = payload as SignalPayload;
        if (msg.kind === "watch-request" && msg.from) {
          const viewer = msg.from;
          if (!shareOnRef.current || !streamRef.current) {
            void send({ kind: "not-sharing", from: userId, to: viewer });
            return;
          }
          closePc(viewer);
          try {
            const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
            pcsRef.current.set(viewer, pc);
            streamRef.current.getTracks().forEach((t) => pc.addTrack(t, streamRef.current!));
            pc.onicecandidate = (e) => {
              if (e.candidate) {
                void send({ kind: "ice", from: userId, to: viewer, candidate: e.candidate.toJSON() });
              }
            };
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            void send({ kind: "offer", from: userId, to: viewer, sdp: pc.localDescription ?? undefined });
          } catch {
            closePc(viewer);
          }
        } else if (msg.kind === "answer" && msg.from && msg.sdp) {
          const pc = pcsRef.current.get(msg.from);
          if (pc) await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp)).catch(() => {});
        } else if (msg.kind === "ice" && msg.from && msg.candidate) {
          const pc = pcsRef.current.get(msg.from);
          if (pc) await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
        } else if (msg.kind === "bye" && msg.from) {
          closePc(msg.from);
        } else if (msg.kind === "share-request" && msg.from) {
          // HR nudge → Accept popup (only when not already sharing).
          if (!shareOnRef.current) setNudged(true);
        }
      })
      .subscribe();

    return () => {
      pcsRef.current.forEach((_, v) => closePc(v));
      void supabase.removeChannel(channel);
    };
  }, [enabled, userId, closePc]);

  // Stop capture when the tab unloads so HR never sees a frozen frame.
  useEffect(() => {
    if (!enabled) return;
    const onUnload = () => {
      streamRef.current?.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          /* noop */
        }
      });
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [enabled]);

  if (!enabled) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* noop */
    }
    setAsk(false);
  };

  return (
    <>
      {sharing ? (
        <div className="fixed bottom-4 right-4 z-[150] flex items-center gap-2 rounded-full border border-[rgba(63,185,80,0.5)] bg-[rgba(13,17,23,0.92)] py-1.5 pr-1.5 pl-3 shadow-[0_8px_30px_-8px_rgba(63,185,80,0.5)]">
          <span className="att-pill att-pill-green !py-0.5 !text-[11px]">
            <span className="dot" /> Sharing live
          </span>
          <button
            type="button"
            onClick={() => {
              try {
                sessionStorage.setItem(DISMISS_KEY, "1");
              } catch {
                /* noop */
              }
              stopShare(false);
            }}
            className="btn-mini shrink-0"
          >
            Stop
          </button>
        </div>
      ) : null}

      {ask && !sharing ? (
        <DialogPortal>
          <div role="dialog" aria-modal="true" aria-label="Screen sharing" className="admin-dialog admin-dialog-backdrop">
            <div className="admin-dialog-shell" style={{ maxWidth: 440 }}>
              <div className="admin-dialog-body">
                <p className="admin-dialog-kicker">Monitoring · Screen sharing</p>
                <h2 className="admin-dialog-title">Share your screen</h2>
                <p className="admin-dialog-subtitle">
                  Company policy: HR may view your screen during work hours. Keep sharing
                  on while LearnHub is open — HR will be notified if you stop.
                </p>
                {needMonitor ? (
                  <p role="alert" className="flash flash-error mt-3">
                    Select Entire Screen only — Tab or Window sharing is not allowed.
                  </p>
                ) : (
                  <p className="t-faint mt-3 text-xs">
                    In the browser dialog, choose the Entire Screen tab, then press Share.
                  </p>
                )}
                <div className="admin-dialog-actions">
                  <button type="button" onClick={dismiss} className="btn-primer-secondary flex-1">
                    Not now
                  </button>
                  <button type="button" onClick={() => void startShare()} className="btn-primer-primary flex-1">
                    Share Screen
                  </button>
                </div>
              </div>
            </div>
          </div>
        </DialogPortal>
      ) : null}

      {nudged && !sharing ? (
        <DialogPortal>
          <div role="dialog" aria-modal="true" aria-label="HR screen request" className="admin-dialog admin-dialog-backdrop">
            <div className="admin-dialog-shell" style={{ maxWidth: 440 }}>
              <div className="admin-dialog-body">
                <p className="admin-dialog-kicker">Monitoring · HR request</p>
                <h2 className="admin-dialog-title">HR wants to view your screen</h2>
                <p className="admin-dialog-subtitle">
                  Screen sharing starts as soon as you press Accept. The browser will ask
                  once which screen to share.
                </p>
                {needMonitor ? (
                  <p role="alert" className="flash flash-error mt-3">
                    Select Entire Screen only — Tab or Window sharing is not allowed.
                  </p>
                ) : (
                  <p className="t-faint mt-3 text-xs">
                    In the browser dialog, choose the Entire Screen tab, then press Share.
                  </p>
                )}
                <div className="admin-dialog-actions">
                  <button type="button" onClick={() => setNudged(false)} className="btn-primer-secondary flex-1">
                    Later
                  </button>
                  <button type="button" onClick={() => void startShare()} className="btn-primer-primary flex-1">
                    Accept &amp; Share
                  </button>
                </div>
              </div>
            </div>
          </div>
        </DialogPortal>
      ) : null}
    </>
  );
}
