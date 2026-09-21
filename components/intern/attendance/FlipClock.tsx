"use client";

import { useState } from "react";

function FlipDigit({ d }: { d: string }) {
  const [prevD, setPrevD] = useState(d);
  const [oldD, setOldD] = useState(d);
  const [flapKey, setFlapKey] = useState(0);

  // Render-phase adjust (sanctioned React pattern): on digit change, keep
  // the old value on the animated flap and remount it to replay the flip.
  if (prevD !== d) {
    setOldD(prevD);
    setPrevD(d);
    setFlapKey((k) => k + 1);
  }

  return (
    <span className="flip-digit" aria-hidden="true">
      <span className="flip-half flip-top">
        <span>{d}</span>
      </span>
      <span className="flip-half flip-bottom">
        <span>{d}</span>
      </span>
      {flapKey > 0 ? (
        <span className="flip-half flip-flap" key={flapKey}>
          <span>{oldD}</span>
        </span>
      ) : null}
    </span>
  );
}

function FlipGroup({ value, label }: { value: string; label: string }) {
  return (
    <span className="flip-group" role="presentation" aria-label={label}>
      <FlipDigit d={value[0] ?? "0"} />
      <FlipDigit d={value[1] ?? "0"} />
    </span>
  );
}

/**
 * 3D split-flap clock (flipclock.online style): glass digit cards, top flap
 * rotates down on every change. Pure CSS 3D, no libraries. Ticks from the
 * parent's 1s interval — seconds flap every second.
 */
export function FlipClock({ now }: { now: Date }) {
  const s =
    now
      .toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata",
      })
      .match(/(\d+):(\d+):(\d+)\s*(am|pm)/i) ?? [];

  const hh = (s[1] ?? "00").padStart(2, "0");
  const mm = (s[2] ?? "00").padStart(2, "0");
  const ss = (s[3] ?? "00").padStart(2, "0");
  const meridiem = (s[4] ?? "").toLowerCase();

  return (
    <span
      className="flip-clock"
      role="timer"
      aria-label={`Current time ${hh}:${mm}:${ss} ${meridiem}`}
    >
      <FlipGroup value={hh} label={`${hh} hours`} />
      <span className="flip-colon" aria-hidden="true">
        :
      </span>
      <FlipGroup value={mm} label={`${mm} minutes`} />
      <span className="flip-colon" aria-hidden="true">
        :
      </span>
      <FlipGroup value={ss} label={`${ss} seconds`} />
      <span className="flip-ampm" aria-hidden="true">
        {meridiem}
      </span>
    </span>
  );
}
