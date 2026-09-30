/** Execute intern JS in an isolated vm context with a hard timeout. */

import vm from "node:vm";

export type RunOutcome =
  | { ok: true; value: unknown; printed: string[] }
  | { ok: false; error: string };

const TIMEOUT_MS = 3000;

function scriptHeader(): string {
  // Block all I/O + process access inside the sandbox.
  return `"use strict";
const process = undefined;
const require = undefined;
const module = undefined;
const __filename = undefined;
const __dirname = undefined;
const fetch = undefined;
const setTimeout = undefined;
const setInterval = undefined;
`;
}

/**
 * Load a JS file in a fresh context and call fn(...args).
 * Returns the return value plus anything printed via console.log.
 */
export function runJsFunction(code: string, fn: string, args: unknown[]): RunOutcome {
  const printed: string[] = [];
  const sandbox: Record<string, unknown> = {
    console: {
      log: (...a: unknown[]) => {
        printed.push(a.map((x) => (typeof x === "string" ? x : JSON.stringify(x) ?? String(x))).join(" "));
      },
      error: () => {},
      warn: () => {},
    },
  };
  const invokeArgs = JSON.stringify(args);
  const script = `${scriptHeader()}\nvar __result__;\n${code}\n__result__ = (${fn}).apply(null, ${invokeArgs});`;
  try {
    const ctx = vm.createContext(sandbox);
    vm.runInContext(script, ctx, { timeout: TIMEOUT_MS });
    return { ok: true, value: (sandbox as Record<string, unknown>).__result__, printed };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/timed out|Script execution timed out/i.test(msg)) return { ok: false, error: "Timed out after 3s (infinite loop?)." };
    return { ok: false, error: tidyVmError(msg) };
  }
}

function tidyVmError(msg: string): string {
  return msg
    .replace(/\s+/g, " ")
    .replace(/^[^:]*:\s*/, "")
    .slice(0, 300);
}

/** Micro-benchmark: total ms for `iters` calls (inside one vm run). */
export function timeJsFunction(
  code: string,
  fn: string,
  args: unknown[],
  iters = 300,
): { ok: true; ms: number } | { ok: false; error: string } {
  const invokeArgs = JSON.stringify(args);
  const script =
    `${scriptHeader()}\nvar __t0__, __ms__;\n${code}\n` +
    `__t0__ = Date.now();\nfor (var __i__ = 0; __i__ < ${iters}; __i__++) { (${fn}).apply(null, ${invokeArgs}); }\n__ms__ = Date.now() - __t0__;`;
  const sandbox: Record<string, unknown> = {
    console: { log: () => {}, error: () => {}, warn: () => {} },
  };
  try {
    const ctx = vm.createContext(sandbox);
    vm.runInContext(script, ctx, { timeout: Math.max(5000, iters) });
    const ms = (sandbox as Record<string, unknown>).__ms__;
    return typeof ms === "number" ? { ok: true, ms } : { ok: false, error: "No timing captured." };
  } catch (e) {
    return { ok: false, error: tidyVmError(e instanceof Error ? e.message : String(e)) };
  }
}

/** Deep equality for JSON values + NaN (division edge cases). */export function deepEqual(a: unknown, b: unknown): boolean {
  if (typeof a === "number" && typeof b === "number" && Number.isNaN(a) && Number.isNaN(b)) return true;
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) < 1e-9;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => deepEqual(x, (b as unknown[])[i]));
  }
  if (a !== null && b !== null && typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a as object);
    const kb = Object.keys(b as object);
    return ka.length === kb.length && ka.every((k) => deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
  }
  return a === b;
}
