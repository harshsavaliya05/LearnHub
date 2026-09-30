/**
 * Multi-language execution via Piston (public runner, no key needed).
 * Python / Ruby / PHP function tasks get REAL executed proof, same as JS.
 * Any failure (network, rate limit, compile error) falls back to static
 * gates — never a guessed verdict.
 */

const PISTON = "https://emkc.org/api/v2/piston";
const TIMEOUT_MS = 20000;

type Runtime = { language: string; version: string };
let runtimeCache: Runtime[] | null = null;

async function runtimes(): Promise<Runtime[] | null> {
  if (runtimeCache) return runtimeCache;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    const res = await fetch(`${PISTON}/runtimes`, { signal: ctrl.signal, cache: "no-store" });
    clearTimeout(timer);
    if (!res.ok) return null;
    runtimeCache = (await res.json()) as Runtime[];
    return runtimeCache;
  } catch {
    return null;
  }
}

export type Lang = "python" | "ruby" | "php";

const LANG_ALIAS: Record<Lang, string[]> = {
  python: ["python", "python3"],
  ruby: ["ruby"],
  php: ["php"],
};

/** Build runnable source: original code + a JSON-printing call harness. */
export function buildHarness(lang: Lang, code: string, fn: string, argvJson: string): string | null {
  if (lang === "python") {
    return `${code}\nimport json as __ac_json, sys as __ac_sys\n__ac_args = __ac_json.loads(__ac_sys.argv[1])\nprint("__AC_S__")\nprint(__ac_json.dumps(${fn}(*__ac_args), default=str))\nprint("__AC_E__")\n`;
  }
  if (lang === "ruby") {
    return `${code}\nrequire 'json'\n__ac_args = JSON.parse(ARGV[0])\nputs "__AC_S__"\nputs JSON.generate(${fn}(*__ac_args))\nputs "__AC_E__"\n`;
  }
  if (lang === "php") {
    // Code after a closing ?> tag would run as HTML — strip it first.
    const stripped = code.replace(/\?>\s*$/, "");
    const open = /<\?php/i.test(stripped) ? "" : "<?php\n";
    return `${open}${stripped}\n$__ac_args = json_decode($argv[1], true);\necho "__AC_S__\\n";\necho json_encode(call_user_func(${JSON.stringify(fn)}, ...$__ac_args));\necho "\\n__AC_E__\\n";\n`;
  }
  return null;
}

/** Extract the JSON result between harness markers. */
export function parseHarnessOut(stdout: string): { ok: true; value: unknown } | { ok: false; error: string } {
  const s = stdout.indexOf("__AC_S__");
  const e = stdout.indexOf("__AC_E__");
  if (s < 0 || e <= s) return { ok: false, error: "No output captured (crash before result?)." };
  const raw = stdout.slice(s + "__AC_S__".length, e).trim();
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false, error: `Unparseable output: ${raw.slice(0, 120)}` };
  }
}

export type PistonOutcome =
  | { ok: true; value: unknown }
  | { ok: false; error: string; fallback: boolean };

export async function runPistonFunction(
  lang: Lang,
  code: string,
  fn: string,
  args: unknown[],
): Promise<PistonOutcome> {
  const runtimesList = await runtimes();
  const alias = LANG_ALIAS[lang].find((a) => runtimesList?.some((r) => r.language === a));
  if (!runtimesList || !alias) return { ok: false, error: "Remote runner unavailable.", fallback: true };
  const version = runtimesList.filter((r) => r.language === alias).map((r) => r.version).sort().pop()!;
  const source = buildHarness(lang, code, fn, JSON.stringify(args));
  if (!source) return { ok: false, error: "Harness build failed.", fallback: true };
  const ext = lang === "python" ? "py" : lang === "ruby" ? "rb" : "php";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${PISTON}/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: alias,
        version,
        files: [{ name: `main.${ext}`, content: source }],
        stdin: "",
        args: [JSON.stringify(args)],
        run_timeout: 10000,
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) return { ok: false, error: `Runner HTTP ${res.status}.`, fallback: true };
    const body = (await res.json()) as {
      run?: { stdout?: string; stderr?: string; code?: number };
      message?: string;
    };
    if (body.message) return { ok: false, error: body.message.slice(0, 150), fallback: true };
    const run = body.run;
    if (!run) return { ok: false, error: "Runner gave no result.", fallback: true };
    if ((run.code ?? 0) !== 0 && !run.stdout?.includes("__AC_S__")) {
      const err = (run.stderr ?? "runtime error").replace(/\s+/g, " ").slice(0, 250);
      return { ok: false, error: `Crashed: ${err}`, fallback: false };
    }
    const parsed = parseHarnessOut(run.stdout ?? "");
    return parsed.ok ? { ok: true, value: parsed.value } : { ok: false, error: parsed.error, fallback: false };
  } catch {
    return { ok: false, error: "Runner unreachable.", fallback: true };
  } finally {
    clearTimeout(timer);
  }
}
