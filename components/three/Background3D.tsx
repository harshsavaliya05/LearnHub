"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { BackgroundFallback } from "./BackgroundFallback";
import { isWebGLAvailable } from "./webgl";

/**
 * The WebGL scene (and the `three` bundle) is code-split behind a dynamic
 * import with `ssr: false`, so it never touches the server bundle or the
 * initial page payload. Renders the CSS fallback while deciding / loading.
 */
const SceneBackground = dynamic(() => import("./SceneBackground").then((mod) => mod.SceneBackground), {
  ssr: false,
  loading: () => <BackgroundFallback />,
});

export function Background3D() {
  const [canUseWebGL, setCanUseWebGL] = useState<boolean | null>(null);

  useEffect(() => {
    // Deferred to the next frame: the server and the first client paint both
    // render the static fallback (no hydration mismatch), then we upgrade to
    // WebGL without blocking the initial paint.
    const frame = requestAnimationFrame(() => {
      setCanUseWebGL(isWebGLAvailable());
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  if (canUseWebGL === null) return <BackgroundFallback />;
  if (!canUseWebGL) return <BackgroundFallback />;

  return <SceneBackground />;
}