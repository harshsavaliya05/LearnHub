/** Shared shapes for the auto-check engine (pure, no I/O). */

export type CheckStatus = "unchecked" | "checking" | "verified" | "failed" | "unclear";

/** One executable check derived from the HR task text. */
export type AutoTest = {
  /** Stable id, e.g. "ex-1". */
  id: string;
  /** Human label shown to the intern, e.g. "add(2, 3) → 5". */
  label: string;
  /** Hidden tests catch hardcoded outputs — never shown before the run. */
  visible: boolean;
  /** "call": run fn(...args), expect `expected`. "requirement": concept must exist in code. */
  kind: "call" | "requirement";
  /** Target function name in the intern's code (call only). */
  fn: string;
  /** Arguments to call it with (JSON values, call only). */
  args: unknown[];
  /** Expected return value (call) or evidence description (requirement). */
  expected: unknown;
  /** Compare stdout instead of the return value. */
  viaConsole?: boolean;
  /** Keywords proving the requirement (requirement only). */
  keywords?: string[];
};

export type TestOutcome = {
  id: string;
  label: string;
  visible: boolean;
  passed: boolean;
  /** Exact mismatch detail for failed tests. */
  detail?: string;
};

/** Verdict stored on attendance_logs.check_result (JSONB). */
export type CheckResult = {
  verdict: Exclude<CheckStatus, "unchecked" | "checking">;
  /** e.g. "4/4 checks passed — executed proof". */
  summary: string;
  /** Detected language of the checked code. */
  language: string | null;
  /** Functions the engine found in the repo. */
  foundFunctions: string[];
  tests: TestOutcome[];
  /** Static gates that always run (repo reachable, has code, ...). */
  gates: { label: string; passed: boolean; detail?: string }[];
  /** Machine-readable reason codes: crash | empty | no-checks | mismatch ... */
  reasons: string[];
  /** Advisory quality scan — shown to the intern, never flips the verdict. */
  quality: import("./quality").QualityFinding[];
  /** Measured JS speed, when a function executed (total ms for 300 calls). */
  benchmarkMs: number | null;
  checkedAt: string;
};

export type RepoFile = {
  path: string;
  /** Decoded text (truncated to MAX_FILE_CHARS). */
  text: string;
  truncated: boolean;
};
