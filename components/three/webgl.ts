/**
 * WebGL availability check for selecting the background renderer.
 *
 * Guarded for SSR (returns `false` when `window`/`document` don't exist), so
 * it is safe to call from render code in client components.
 */
export function isWebGLAvailable(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  try {
    const canvas = document.createElement("canvas");
    // NOTE: check for ANY context (WebGL2 returns WebGL2RenderingContext,
    // which is NOT an instanceof WebGLRenderingContext — that classic check
    // fails on every modern browser and wrongly disables all 3D).
    const gl =
      canvas.getContext("webgl2") ?? canvas.getContext("webgl") ?? canvas.getContext("experimental-webgl");
    return gl !== null;
  } catch {
    return false;
  }
}