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
    const gl =
      canvas.getContext("webgl2") ?? canvas.getContext("webgl") ?? canvas.getContext("experimental-webgl");
    return gl !== null && gl instanceof WebGLRenderingContext;
  } catch {
    return false;
  }
}