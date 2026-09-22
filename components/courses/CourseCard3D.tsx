"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";

import { DialogPortal } from "@/components/portal/DialogPortal";

/** Stable hue per course title for the icon + glow tint. */
function hueFor(title: string): number {
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) % 360;
  return h;
}

const LAUNCH_MS = 520;

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Premium course card: static centered layout (no hover motion), glossy orb
 * icon with per-course hue, slow orbit ring, cursor glare, staggered
 * entrance. `launching` plays the spin + grow launch animation (used with a
 * delayed navigation); `animateLaunch` does click-intercept + delayed push
 * internally for link cards.
 */
export function CourseCard3D({
  title,
  slug,
  description,
  icon,
  index = 0,
  href,
  actions,
  launching = false,
  animateLaunch = false,
}: {
  title: string;
  slug: string;
  description: string | null;
  icon: string | null;
  index?: number;
  href?: string;
  actions?: ReactNode;
  launching?: boolean;
  animateLaunch?: boolean;
}) {
  const router = useRouter();
  const [internalLaunch, setInternalLaunch] = useState(false);
  const isLaunching = launching || internalLaunch;
  const iconWrapRef = useRef<HTMLSpanElement>(null);
  const [veil, setVeil] = useState<{ x: number; y: number } | null>(null);

  // When launch starts, pin an expanding color veil on the orb's position.
  useEffect(() => {
    if (!isLaunching || reducedMotion()) return;
    const r = iconWrapRef.current?.getBoundingClientRect();
    if (r) setVeil({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    else setVeil(null);
  }, [isLaunching]);
  const hue = hueFor(title);
  const style = {
    "--c3d-hue": hue,
    animationDelay: `${Math.min(index, 11) * 70}ms`,
  } as CSSProperties;

  const onLinkClick = (e: MouseEvent) => {
    if (!animateLaunch || !href || internalLaunch) return;
    e.preventDefault();
    if (reducedMotion()) {
      router.push(href);
      return;
    }
    setInternalLaunch(true);
    window.setTimeout(() => router.push(href), LAUNCH_MS);
  };

  const inner = (
    <>
      <span aria-hidden="true" className="course3d-glare" />
      <span aria-hidden="true" className="course3d-ring" />
      <span className="course3d-slug">{slug}</span>
      <div className="course3d-top">
        <span ref={iconWrapRef} className="course3d-iconwrap">
          <span aria-hidden="true" className="course3d-orbit" />
          <span className="course3d-icon">{(icon || title).slice(0, 2).toUpperCase()}</span>
        </span>
      </div>
      <div className="course3d-body">
        <h2 className="course3d-title">{title}</h2>
        <p className="course3d-desc">{description || "No description yet."}</p>
      </div>
      <span aria-hidden="true" className="course3d-div" />
      {actions ? <div className="course3d-actions">{actions}</div> : null}
    </>
  );

  if (href) {
    return (
      <>
        <Link
          href={href}
          onClick={onLinkClick}
          className={`course3d${isLaunching ? " is-launching" : ""}`}
          style={style}
        >
          {inner}
        </Link>
        {veil ? (
          <DialogPortal>
            <span
              aria-hidden="true"
              className="course3d-veil"
              style={{ left: veil.x, top: veil.y, "--c3d-hue": hue } as CSSProperties}
            />
            <span
              aria-hidden="true"
              className="course3d-veil-title"
              style={{ "--c3d-hue": hue } as CSSProperties}
            >
              {title}
            </span>
          </DialogPortal>
        ) : null}
      </>
    );
  }
  return (
    <>
      <article className={`course3d${isLaunching ? " is-launching" : ""}`} style={style}>
        {inner}
      </article>
      {veil ? (
        <DialogPortal>
          <span
            aria-hidden="true"
            className="course3d-veil"
            style={{ left: veil.x, top: veil.y, "--c3d-hue": hue } as CSSProperties}
          />
          <span
            aria-hidden="true"
            className="course3d-veil-title"
            style={{ "--c3d-hue": hue } as CSSProperties}
          >
            {title}
          </span>
        </DialogPortal>
      ) : null}
    </>
  );
}
