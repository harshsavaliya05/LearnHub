"use client";

import { useEffect, useRef, useState } from "react";

import { createClient } from "@/lib/supabase/client";

const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

type SignalPayload = {
  kind: "watch-request" | "offer" | "answer" | "ice" | "bye" | "not-sharing";
  from: string;
  to?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

type Status = "connecting" | "live" | "off" | "error";

/**
 * HR live screen viewer (WebRTC watch side). Joins screen:{internId},
 * requests the stream, renders it. No recording — view-only.
 */
export function ScreenViewer({ internId, name }: { internId: string; name: string }) {
  const [status, setStatus] = useState<Status>("connecting");
  const [attempt, setAttempt] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const viewerRef = useRef<string | null>(null);
  if (!viewerRef.current) {
    viewerRef.current = `hr-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  }

  useEffect(() => {
    const viewer = viewerRef.current!;
    const supabase = createClient();
    const channel = supabase.channel(`screen:${internId}`);
    let pc: RTCPeerConnection | null = null;
    let settled = false;
    setStatus("connecting");

    const send = (payload: SignalPayload) =>
      channel.send({ type: "broadcast", event: "signal", payload });

    const closePc = () => {
      if (pc) {
        try {
          pc.close();
        } catch {
          /* noop */
        }
        pc = null;
      }
    };

    channel
      .on("broadcast", { event: "signal" }, async ({ payload }) => {
        const msg = payload as SignalPayload;
        if (msg.to !== viewer) return;
        if (msg.kind === "offer" && msg.sdp) {
          try {
            closePc();
            pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
            pc.ontrack = (e) => {
              const [stream] = e.streams;
              if (videoRef.current && stream) {
                videoRef.current.srcObject = stream;
                settled = true;
                setStatus("live");
              }
            };
            pc.onicecandidate = (e) => {
              if (e.candidate) {
                void send({ kind: "ice", from: viewer, candidate: e.candidate.toJSON() });
              }
            };
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            void send({ kind: "answer", from: viewer, sdp: pc.localDescription ?? undefined });
          } catch {
            setStatus("error");
          }
        } else if (msg.kind === "ice" && msg.candidate && pc) {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
        } else if (msg.kind === "not-sharing") {
          settled = true;
          setStatus("off");
        }
      })
      .subscribe((s) => {
        if (s === "SUBSCRIBED") {
          void send({ kind: "watch-request", from: viewer });
        } else if (s === "CLOSED" || s === "CHANNEL_ERROR") {
          setStatus((prev) => (prev === "live" ? prev : "error"));
        }
      });

    const timer = window.setTimeout(() => {
      if (!settled) setStatus((prev) => (prev === "live" ? prev : "error"));
    }, 15000);

    return () => {
      window.clearTimeout(timer);
      try {
        void send({ kind: "bye", from: viewer });
      } catch {
        /* noop */
      }
      closePc();
      void supabase.removeChannel(channel);
    };
  }, [internId, attempt]);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-xl border t-border bg-black">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="aspect-video w-full object-contain"
          aria-label={`${name} live screen`}
        />
        {status !== "live" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[rgba(0,0,0,0.72)] p-6 text-center">
            {status === "connecting" ? (
              <>
                <span className="att-pill att-pill-blue"><span className="dot" /> Connecting…</span>
                <p className="t-faint text-xs">Waiting for {name}&apos;s browser to answer.</p>
              </>
            ) : status === "off" ? (
              <>
                <span className="att-pill att-pill-amber"><span className="dot" /> Not sharing</span>
                <p className="t-faint text-xs">{name} is not sharing right now. Send a Request Screen nudge.</p>
              </>
            ) : (
              <>
                <span className="att-pill att-pill-red"><span className="dot" /> Could not connect</span>
                <p className="t-faint text-xs">No answer in 15s — they may be offline or behind a strict firewall.</p>
                <button
                  type="button"
                  onClick={() => setAttempt((a) => a + 1)}
                  className="btn-primer-secondary mt-1 !w-auto px-5"
                >
                  Retry
                </button>
              </>
            )}
          </div>
        ) : (
          <span className="att-pill att-pill-green absolute top-3 left-3 !text-[11px]">
            <span className="dot" /> LIVE · {name}
          </span>
        )}
      </div>
      <p className="t-faint text-xs">View-only — no recording. Screens update in near real time (~1s delay).</p>
    </div>
  );
}
