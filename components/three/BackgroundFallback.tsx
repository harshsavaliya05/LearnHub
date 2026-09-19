/**
 * Graceful fallback shown when WebGL is unavailable (or while the WebGL
 * scene chunk loads): layered dark gradient with slowly drifting glow orbs
 * and a sparse field of softly pulsing dots. Pure CSS — zero WebGL.
 */
export function BackgroundFallback() {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      <div className="fallback-orb fallback-orb-green" />
      <div className="fallback-orb fallback-orb-blue" />
      <div className="fallback-orb fallback-orb-dim" />
      <div className="fallback-dots" />
    </div>
  );
}