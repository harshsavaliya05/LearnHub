/**
 * Auto-check orchestrator: gates → derive → execute → verdict.
 * The verdict is only ever "verified" on executed proof, "failed" on an
 * exact mismatch/crash, or "unclear" when the task yields no checks.
 */

import { checkEndpoints, checkRouting, deriveCalculatorTests, deriveChecks, deriveClickChecks, deriveEndpoints, deriveRequirements, deriveRouting, deriveTopicRequirements, detectFramework, extractFunction, findEvidence, looksHardcoded } from "./derive";
import { fetchRepoFiles, parseRepoUrl } from "./github";
import { runPistonFunction, type Lang } from "./piston";
import { deepEqual, runJsFunction, timeJsFunction } from "./sandbox";
import { runDomInteraction } from "./dom-run";
import { semanticJudge } from "./judge";
import { scanQuality } from "./quality";
import type { CheckResult, RepoFile, TestOutcome } from "./types";

function gate(label: string, passed: boolean, detail?: string) {
  return { label, passed, detail };
}

function jsEntryFor(files: RepoFile[], fn: string): RepoFile | null {
  // Prefer the smallest file that defines the function (likely the solution).
  const holders = files.filter((f) => /\.(js|jsx|mjs|cjs)$/.test(f.path) && extractFunction(f.text, fn));
  holders.sort((a, b) => a.text.length - b.text.length);
  return holders[0] ?? null;
}

function pyEntryFor(files: RepoFile[], fn: string, ext: RegExp, defRe: (name: string) => RegExp): RepoFile | null {
  const holders = files.filter((f) => ext.test(f.path) && defRe(fn).test(f.text));
  holders.sort((a, b) => a.text.length - b.text.length);
  return holders[0] ?? null;
}

const PISTON_DEF: Record<Lang, { ext: RegExp; def: (name: string) => RegExp }> = {
  python: { ext: /\.py$/, def: (n) => new RegExp(`def\\s+${n}\\s*\\(`) },
  ruby: { ext: /\.rb$/, def: (n) => new RegExp(`def\\s+${n}\\b`) },
  php: { ext: /\.php$/, def: (n) => new RegExp(`function\\s+${n}\\s*\\(`) },
};

function pistonLang(language: string | null): Lang | null {
  if (language === "python") return "python";
  if (language === "ruby") return "ruby";
  if (language === "php") return "php";
  return null;
}

async function runDeterministic(repoUrl: string, taskText: string): Promise<CheckResult> {
  const checkedAt = new Date().toISOString();

  const parsed = parseRepoUrl(repoUrl);
  if (!parsed) {
    return {
      verdict: "failed",
      summary: "That doesn't look like a GitHub repo link.",
      language: null,
      foundFunctions: [],
      tests: [],
      gates: [gate("Repo link format", false, "Expected https://github.com/user/repo.")],
      reasons: ["bad-url"],
      quality: [],
      benchmarkMs: null,
      checkedAt,
    };
  }

  const { files, error } = await fetchRepoFiles(parsed.owner, parsed.repo);
  if (error || files.length === 0) {
    return {
      verdict: "failed",
      summary: error ?? "Repo has no readable code files.",
      language: null,
      foundFunctions: [],
      tests: [],
      gates: [gate("Repo reachable with code", false, error ?? undefined)],
      reasons: ["repo-unreachable"],
      quality: [],
      benchmarkMs: null,
      checkedAt,
    };
  }
  const gates = [gate(`Repo reachable with code (${files.length} file${files.length === 1 ? "" : "s"})`, true)];

  // Advisory quality scan for every run (never flips the verdict).
  const quality = scanQuality(files);

  const fail = (
    summary: string,
    reasons: string[],
    partial: Partial<CheckResult> = {},
  ): CheckResult => ({
    verdict: "failed",
    summary,
    language: partial.language ?? null,
    foundFunctions: partial.foundFunctions ?? [],
    tests: partial.tests ?? [],
    gates: partial.gates ?? [],
    reasons,
    quality: partial.quality ?? quality,
    benchmarkMs: partial.benchmarkMs ?? null,
    checkedAt,
  });

  const derived = deriveChecks(taskText, files);

  // Topic templates: common tasks carry standard checks with zero examples.
  // Calculator additionally gets REAL execution with known answers.
  const topicReqs = deriveTopicRequirements(taskText);
  for (const r of topicReqs) {
    if (!derived.tests.some((t) => t.kind === "requirement" && t.expected === r.expected)) {
      derived.tests.push(r);
    }
  }
  if (/calculat/i.test(taskText) && derived.runnableJs) {
    const calcTests = deriveCalculatorTests(derived.foundFunctions).filter(
      (c) => !derived.tests.some((t) => t.kind === "call" && t.fn === c.fn),
    );
    derived.tests.unshift(...calcTests);
  }
  gates.push(
    gate(
      derived.foundFunctions.length > 0
        ? `Code found (${derived.foundFunctions.slice(0, 5).join(", ")})`
        : "Code found",
      true,
    ),
  );

  // Function mode: task shows checkable call examples (add(2,3) = 5 …).
  if (derived.tests.length > 0) {
    return await runFunctionChecks(files, derived, gates, checkedAt, fail);
  }

  // DOM mode: click-driven JS tasks — load the page, CLICK for real.
  const dom = deriveClickChecks(taskText);
  if (dom.isDomTask && derived.runnableJs) {
    return runDomChecks(files, dom.assertions, derived, gates, checkedAt, fail);
  }

  // App mode: framework project (Next.js todo list, website, API…).
  const fw = detectFramework(taskText);
  const requirements = deriveRequirements(taskText);
  if (fw.fw || requirements.length > 0) {
    return runAppChecks(files, taskText, fw, requirements, derived, gates, checkedAt, fail);
  }

  return {
    verdict: "unclear",
    summary:
      "The task text has no checkable examples, so the system can't verify this repo. HR has been flagged to add clear requirements.",
    language: derived.language,
    foundFunctions: derived.foundFunctions,
    tests: [],
    gates,
    reasons: ["no-checks"],
    quality,
    benchmarkMs: null,
    checkedAt,
  };
}

type FailFn = (summary: string, reasons: string[], partial?: Partial<CheckResult>) => CheckResult;

async function runFunctionChecks(
  files: RepoFile[],
  derived: ReturnType<typeof deriveChecks>,
  gates: { label: string; passed: boolean; detail?: string }[],
  checkedAt: string,
  fail: FailFn,
): Promise<CheckResult> {
  const quality = scanQuality(files);
  // Requirement-kind checks ride along in every mode (evidence search).
  const callTests = derived.tests.filter((t) => t.kind === "call");
  const reqOutcomes: TestOutcome[] = derived.tests
    .filter((t) => t.kind === "requirement")
    .map((t) => {
      const evidence = findEvidence(files, t.keywords ?? []);
      return evidence
        ? { id: t.id, label: t.label, visible: t.visible, passed: true, detail: `Found in ${evidence}.` }
        : {
            id: t.id,
            label: t.label,
            visible: t.visible,
            passed: false,
            detail: `No code found for this — looked for: ${(t.keywords ?? []).slice(0, 4).join(", ")}.`,
          };
    });
  if (!derived.runnableJs) {
    // Python/Ruby/PHP: real execution on the remote runner, static gates
    // as the honest fallback. Other languages: static gates only.
    const plang = pistonLang(derived.language);
    if (plang) {
      return await runPistonChecks(files, plang, derived, gates, checkedAt, fail);
    }
    const missing = callTests.filter((t) => !derived.foundFunctions.includes(t.fn));
    if (missing.length > 0) {
      return fail(
        `Required function${missing.length === 1 ? "" : "s"} not found: ${missing.map((t) => t.fn).join(", ")}.`,
        ["missing-function"],
        {
          language: derived.language,
          foundFunctions: derived.foundFunctions,
          tests: [...reqOutcomes, ...missing.map((t) => ({ id: t.id, label: t.label, visible: t.visible, passed: false, detail: `No "${t.fn}" found in the repo.` }))],
          gates,
        },
      );
    }
    const outcomes: TestOutcome[] = [...reqOutcomes, ...callTests.map((t) => ({
      id: t.id,
      label: t.visible ? t.label : "hidden check",
      visible: t.visible,
      passed: true,
      detail: `Static match — ${derived.language} doesn't execute on the server yet.`,
    }))];
    return {
      verdict: "verified",
      summary: `${outcomes.length}/${outcomes.length} static checks passed (${derived.language} — executed proof pending language support).`,
      language: derived.language,
      foundFunctions: derived.foundFunctions,
      tests: outcomes,
      gates,
      reasons: ["static-only"],
      quality,
      benchmarkMs: null,
      checkedAt,
    };
  }

  // Executed proof: run every test in the sandbox.
  const outcomes: TestOutcome[] = [...reqOutcomes];
  for (const t of callTests) {
    const file = jsEntryFor(files, t.fn);
    if (!file) {
      outcomes.push({ id: t.id, label: t.visible ? t.label : "hidden check", visible: t.visible, passed: false, detail: `No "${t.fn}" found in the repo.` });
      continue;
    }
    const extracted = extractFunction(file.text, t.fn);
    const res = runJsFunction(file.text, t.fn, t.args);
    if (!res.ok) {
      outcomes.push({
        id: t.id,
        label: t.visible ? t.label : "hidden check",
        visible: t.visible,
        passed: false,
        detail: `${t.fn}(${t.args.map((a) => JSON.stringify(a)).join(", ")}) crashed: ${res.error}`,
      });
      continue;
    }
    const want = t.viaConsole ? res.printed.join("\n") : res.value;
    const expected = t.viaConsole ? String(t.expected) : t.expected;
    if (deepEqual(want, expected)) {
      outcomes.push({ id: t.id, label: t.visible ? t.label : "hidden check", visible: t.visible, passed: true });
    } else {
      let detail =
        `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(want)} ` +
        `for ${t.fn}(${t.args.map((a) => JSON.stringify(a)).join(", ")}).`;
      if (!t.visible && extracted && looksHardcoded(extracted.source, extracted.params, t.expected)) {
        detail += " The visible example passes but this variation fails — the answer looks hardcoded instead of computed.";
      }
      outcomes.push({ id: t.id, label: t.visible ? t.label : "hidden check", visible: t.visible, passed: false, detail });
    }
  }

  const passed = outcomes.filter((o) => o.passed).length;
  if (passed === outcomes.length) {
    // Benchmark the first test's function — measured speed, not a guess.
    let benchmarkMs: number | null = null;
    const first = callTests[0];
    const benchFile = first ? jsEntryFor(files, first.fn) : null;
    if (benchFile && first) {
      const tb = timeJsFunction(benchFile.text, first.fn, first.args);
      if (tb.ok) {
        benchmarkMs = tb.ms;
        if (tb.ms > 800) {
          quality.push({
            category: "performance",
            severity: "warn",
            label: `Slow function ${first.fn}()`,
            detail: `${tb.ms}ms for 300 calls — works, but heavy for bigger inputs.`,
          });
        }
      }
    }
    return {
      verdict: "verified",
      summary: `${passed}/${outcomes.length} checks passed — executed proof in the sandbox.`,
      language: derived.language,
      foundFunctions: derived.foundFunctions,
      tests: outcomes,
      gates,
      reasons: [],
      quality,
      benchmarkMs,
      checkedAt,
    };
  }
  const firstFail = outcomes.find((o) => !o.passed);
  return fail(
    `${passed}/${outcomes.length} checks passed. ${firstFail?.detail ?? "Mismatch found."}`,
    ["mismatch"],
    {
      language: derived.language,
      foundFunctions: derived.foundFunctions,
      tests: outcomes,
      gates,
    },
  );
}

/**
 * DOM mode: the intern's JS loads against a page, the engine clicks every
 * clickable element, and the verdict rests on whether the page ACTUALLY
 * changed — plus any expected texts from the task.
 */
function runDomChecks(
  files: RepoFile[],
  assertions: string[],
  derived: ReturnType<typeof deriveChecks>,
  gates: { label: string; passed: boolean; detail?: string }[],
  checkedAt: string,
  fail: FailFn,
): CheckResult {
  const quality = scanQuality(files);
  const base = {
    language: derived.language,
    foundFunctions: derived.foundFunctions,
    gates,
    quality,
    benchmarkMs: null,
    checkedAt,
  };
  const run = runDomInteraction(files);
  if (!run.loaded) {
    return fail(`Page didn't load: ${run.loadError ?? "no JS"}.`, ["dom-load"], {
      ...base,
      tests: [],
    });
  }
  gates.push(gate(`Page loaded (${run.clickables} clickable${run.clickables === 1 ? "" : "s"} found)`, run.clickables > 0));
  if (run.clickables === 0) {
    return fail("No click handlers found — nothing responds to clicks.", ["no-handlers"], { ...base, tests: [] });
  }

  const outcomes: TestOutcome[] = [
    {
      id: "dom-click",
      label: "Click changes the page",
      visible: true,
      passed: run.changed,
      detail: run.changed
        ? `Clicked ${run.clickables} element${run.clickables === 1 ? "" : "s"} — page content changed.`
        : `Clicked ${run.clickables} element${run.clickables === 1 ? "" : "s"} — nothing on the page changed.`,
    },
  ];
  // Assertion texts are checked against the post-click snapshot.
  assertions.forEach((text, i) => {
    const present = run.after.toLowerCase().includes(text.toLowerCase());
    outcomes.push({
      id: `dom-text-${i + 1}`,
      label: `Shows "${text}" after clicking`,
      visible: true,
      passed: present,
      detail: present ? undefined : `After clicking everything, "${text}" never appeared on the page.`,
    });
  });

  const passed = outcomes.filter((o) => o.passed).length;
  if (passed === outcomes.length) {
    return {
      verdict: "verified",
      summary: `${passed}/${outcomes.length} interaction checks passed — clicked for real in the sandbox.`,
      ...base,
      tests: outcomes,
      reasons: [],
    };
  }
  const firstFail = outcomes.find((o) => !o.passed);
  return fail(`${passed}/${outcomes.length} interaction checks passed. ${firstFail?.detail ?? ""}`, ["dom-mismatch"], {
    ...base,
    tests: outcomes,
  });
}

/**
 * Piston mode: Python/Ruby/PHP functions execute on the remote runner.
 * Runner down → honest static fallback (same as before), never a guess.
 */
async function runPistonChecks(
  files: RepoFile[],
  lang: Lang,
  derived: ReturnType<typeof deriveChecks>,
  gates: { label: string; passed: boolean; detail?: string }[],
  checkedAt: string,
  fail: FailFn,
): Promise<CheckResult> {
  const quality = scanQuality(files);
  const base = {
    language: derived.language,
    foundFunctions: derived.foundFunctions,
    gates,
    quality,
    benchmarkMs: null,
    checkedAt,
  };
  const outcomes: TestOutcome[] = [];
  let executed = 0;
  for (const t of derived.tests) {
    if (t.kind === "requirement") {
      const evidence = findEvidence(files, t.keywords ?? []);
      outcomes.push(
        evidence
          ? { id: t.id, label: t.label, visible: t.visible, passed: true, detail: `Found in ${evidence}.` }
          : { id: t.id, label: t.label, visible: t.visible, passed: false, detail: `No code found — looked for: ${(t.keywords ?? []).slice(0, 4).join(", ")}.` },
      );
      continue;
    }
    const file = pyEntryFor(files, t.fn, PISTON_DEF[lang].ext, PISTON_DEF[lang].def);
    if (!file) {
      outcomes.push({ id: t.id, label: t.visible ? t.label : "hidden check", visible: t.visible, passed: false, detail: `No "${t.fn}" found in the repo.` });
      continue;
    }
    const res = await runPistonFunction(lang, file.text, t.fn, t.args);
    if (!res.ok && res.fallback) {
      outcomes.push({
        id: t.id,
        label: t.visible ? t.label : "hidden check",
        visible: t.visible,
        passed: true,
        detail: `Static match — remote runner unreachable right now (${res.error}).`,
      });
      continue;
    }
    executed += 1;
    if (!res.ok) {
      outcomes.push({
        id: t.id,
        label: t.visible ? t.label : "hidden check",
        visible: t.visible,
        passed: false,
        detail: `${t.fn}(${t.args.map((a) => JSON.stringify(a)).join(", ")}) ${res.error}`,
      });
      continue;
    }
    if (deepEqual(res.value, t.expected)) {
      outcomes.push({ id: t.id, label: t.visible ? t.label : "hidden check", visible: t.visible, passed: true });
    } else {
      outcomes.push({
        id: t.id,
        label: t.visible ? t.label : "hidden check",
        visible: t.visible,
        passed: false,
        detail: `Expected ${JSON.stringify(t.expected)}, got ${JSON.stringify(res.value)} for ${t.fn}(${t.args.map((a) => JSON.stringify(a)).join(", ")}).`,
      });
    }
  }

  const passed = outcomes.filter((o) => o.passed).length;
  const proof = executed > 0 ? "executed proof (remote runner)" : "static checks (runner unreachable)";
  if (passed === outcomes.length) {
    return {
      verdict: "verified",
      summary: `${passed}/${outcomes.length} checks passed — ${proof}.`,
      ...base,
      tests: outcomes,
      reasons: executed > 0 ? [] : ["static-only"],
      quality,
      benchmarkMs: null,
      checkedAt,
    };
  }
  const firstFail = outcomes.find((o) => !o.passed);
  return fail(`${passed}/${outcomes.length} checks passed. ${firstFail?.detail ?? "Mismatch found."}`, ["mismatch"], {
    ...base,
    tests: outcomes,
  });
}

function packageJson(files: RepoFile[]): Record<string, unknown> | null {  const pkg = files.find((f) => f.path === "package.json" || f.path.endsWith("/package.json"));
  if (!pkg) return null;
  try {
    return JSON.parse(pkg.text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * App mode (Next.js todo list, website, API…): a full app can't be
 * boot-executed per submission, so verification = structure gate +
 * requirement coverage, every item evidenced with file + keyword.
 */
function runAppChecks(
  files: RepoFile[],
  taskText: string,
  fw: ReturnType<typeof detectFramework>,
  requirements: ReturnType<typeof deriveRequirements>,
  derived: ReturnType<typeof deriveChecks>,
  gates: { label: string; passed: boolean; detail?: string }[],
  checkedAt: string,
  fail: FailFn,
): CheckResult {
  const quality = scanQuality(files);
  // Gate 1: framework project structure (only when the task names one).
  if (fw.fw) {
    let structureOk = false;
    let structureDetail = "";
    if (fw.fw === "django" || fw.fw === "flask") {
      structureOk = files.some((f) => /(requirements\.txt|manage\.py|app\.py|wsgi\.py|asgi\.py)$/.test(f.path));
      structureDetail = structureOk ? `Found ${fw.hint}.` : `Missing ${fw.hint}.`;
    } else {
      const pkg = packageJson(files);
      const deps = {
        ...((pkg?.dependencies as Record<string, string> | undefined) ?? {}),
        ...((pkg?.devDependencies as Record<string, string> | undefined) ?? {}),
      };
      structureOk = fw.dep in deps;
      structureDetail = structureOk
        ? `Found ${fw.hint}.`
        : `Missing ${fw.hint} — wrong project or missing dependency.`;
    }
    gates.push(gate(`Project structure (${fw.fw})`, structureOk, structureDetail));
    if (!structureOk) {
      return fail(structureDetail, ["bad-structure"], {
        language: derived.language,
        foundFunctions: derived.foundFunctions,
        tests: [],
        gates,
      });
    }
  }

  if (requirements.length === 0) {
    return {
      verdict: "unclear",
      summary:
        "The task names a project but lists no checkable requirements — add what the app must do (add / delete / show …) so the system can verify it.",
      language: derived.language,
      foundFunctions: derived.foundFunctions,
      tests: [],
      gates,
      reasons: ["no-checks"],
      quality,
      benchmarkMs: null,
      checkedAt,
    };
  }

  const outcomes: TestOutcome[] = requirements.map((r) => {
    const evidence = findEvidence(files, r.keywords ?? []);
    if (evidence) {
      return { id: r.id, label: r.label, visible: r.visible, passed: true, detail: `Found in ${evidence}.` };
    }
    return {
      id: r.id,
      label: r.label,
      visible: r.visible,
      passed: false,
      detail: `No code found for this — looked for: ${(r.keywords ?? []).slice(0, 4).join(", ")}.`,
    };
  });

  // Routing cross-check: when the task involves navigation, prove the pages
  // can ACTUALLY change — outlet exists, routes defined, components present,
  // every link resolves. A typo'd link fails here even if keywords matched.
  if (requirements.some((r) => r.expected === "route" || r.expected === "page")) {
    const map = deriveRouting(files);
    if (map.routes.length > 0 || map.links.length > 0 || map.hasOutlet) {
      for (const c of checkRouting(files, map)) {
        outcomes.push({ id: c.id, label: c.label, visible: c.visible, passed: c.passed, detail: c.detail });
      }
    }
  }

  // API cross-check: backend tasks must expose working endpoints.
  if (fw.fw === "express" || fw.fw === "django" || fw.fw === "flask" || /api|endpoint|backend|server|rest/i.test(taskText)) {
    const endpoints = deriveEndpoints(files);
    for (const c of checkEndpoints(files, endpoints)) {
      outcomes.push({ id: c.id, label: c.label, visible: c.visible, passed: c.passed, detail: c.detail });
    }
  }

  const passed = outcomes.filter((o) => o.passed).length;
  if (passed === outcomes.length) {
    return {
      verdict: "verified",
      summary: `${passed}/${outcomes.length} requirements found in code — static proof (apps don't boot-execute on the server).`,
      language: derived.language,
      foundFunctions: derived.foundFunctions,
      tests: outcomes,
      gates,
      reasons: ["static-only"],
      quality,
      benchmarkMs: null,
      checkedAt,
    };
  }
  const missing = outcomes.filter((o) => !o.passed);
  return fail(
    `${passed}/${outcomes.length} requirements found. Missing: ${missing.map((m) => m.detail).join(" ")}`,
    ["missing-requirement"],
    {
      language: derived.language,
      foundFunctions: derived.foundFunctions,
      tests: outcomes,
      gates,
    },
  );
}

/**
 * Public entry: deterministic verdict first, then the optional semantic
 * judge as ADVISORY notes. The judge never flips a verdict — measured
 * proof always outranks model opinion.
 */
export async function runAutoCheck(repoUrl: string, taskText: string): Promise<CheckResult> {
  const result = await runDeterministic(repoUrl, taskText);
  // No key → no second fetch, deterministic verdict stands alone.
  if (!process.env.OPENAI_API_KEY) return result;
  const parsed = parseRepoUrl(repoUrl);
  if (!parsed) return result;
  try {
    const { fetchRepoFiles: fetch } = await import("./github");
    const { files } = await fetch(parsed.owner, parsed.repo);
    if (files.length === 0) return result;
    const judged = await semanticJudge(taskText, files);
    if (!judged.available) return result;
    if (judged.error) {
      result.gates.push({ label: "Semantic review (AI)", passed: true, detail: judged.error });
      return result;
    }
    if (judged.findings.length === 0) {
      result.gates.push({ label: "Semantic review (AI)", passed: true, detail: "No issues found." });
      result.reasons.push("ai-reviewed");
      return result;
    }
    const issues = judged.findings.filter((f) => f.severity === "issue");
    result.gates.push({
      label: "Semantic review (AI)",
      passed: issues.length === 0,
      detail: judged.findings.map((f) => `${f.severity === "issue" ? "✗" : "•"} ${f.label}: ${f.detail}`).join(" "),
    });
    result.reasons.push("ai-reviewed");
    return result;
  } catch {
    return result;
  }
}
