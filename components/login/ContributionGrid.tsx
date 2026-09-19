const COLS = 20;
const ROWS = 7;

/** Deterministic pseudo-random levels (fixed seed → identical SSR/client). */
function buildLevels(): number[] {
  let seed = 20260918;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  return Array.from({ length: COLS * ROWS }, (_, i) => {
    const wave = Math.sin(i / 9) * 0.5 + 0.5;
    const r = next() * 0.65 + wave * 0.35;
    if (r < 0.22) return 0;
    if (r < 0.45) return 1;
    if (r < 0.65) return 2;
    if (r < 0.85) return 3;
    return 4;
  });
}

const LEVELS = buildLevels();

/** GitHub dark-mode contribution ramp. */
const CELL_COLORS = ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"];

/**
 * Contribution-grid artifact: authentic activity cells with the GitHub green
 * ramp. Pure decoration (`aria-hidden`); caption carries the meaning.
 */
export function ContributionGrid() {
  return (
    <figure className="rounded-lg border border-[#30363d] bg-[#0d1117] p-4">
      <div
        aria-hidden="true"
        className="grid gap-[3px]"
        style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
      >
        {LEVELS.map((level, i) => (
          <span
            key={i}
            className="aspect-square w-full rounded-[2px]"
            style={{ backgroundColor: CELL_COLORS[level] }}
          />
        ))}
      </div>
      <figcaption className="mt-3 flex items-center justify-between gap-3 text-xs text-[#8b949e]">
        <span>
          <strong className="font-semibold text-[#f0f6fc]">1,248</strong> contributions in
          the last year
        </span>
        <span className="flex items-center gap-1">
          Less
          {CELL_COLORS.map((color) => (
            <i
              key={color}
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-[2px]"
              style={{ backgroundColor: color }}
            />
          ))}
          More
        </span>
      </figcaption>
    </figure>
  );
}