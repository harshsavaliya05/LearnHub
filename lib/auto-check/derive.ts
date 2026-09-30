/**
 * Derive executable checks from the HR task text — zero extra HR work.
 * Only patterns with an unambiguous expected value become tests; anything
 * vague yields no checks (→ "unclear" verdict, never a guessed fail).
 *
 * Anti-hardcode rule: when the task shows 2+ examples for one function,
 * the first is shown to the intern and the rest stay hidden.
 */

import type { AutoTest, RepoFile } from "./types";

export type Derived = {
  language: string | null;
  runnableJs: boolean;
  foundFunctions: string[];
  tests: AutoTest[];
};

const JS_FN =
  /(?:function\s+([A-Za-z_$][\w$]*)\s*\(|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(|([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*=>|export\s+function\s+([A-Za-z_$][\w$]*)\s*\()/g;
const PY_FN = /def\s+([A-Za-z_][\w]*)\s*\(/g;

/** add(2, 3) = 5 · factorial(5)→120 · sum([1,2]) = 3 */
const CALL_EXAMPLE =
  /([A-Za-z_$][\w$]*)\s*\(\s*([^()=;{}]*?)\s*\)\s*(?:=|→|->|=>)\s*(-?\d+(?:\.\d+)?|"[^"]*"|'[^']*'|true|false|null|\[[^\]]*\])/g;

const KEYWORDS = new Set(["if", "for", "while", "switch", "catch", "return"]);

function parseValue(raw: string): unknown {
  const t = raw.trim();
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  if (t === "true") return true;
  if (t === "false") return false;
  if (t === "null") return null;
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'")))
    return t.slice(1, -1);
  if (t.startsWith("[") && t.endsWith("]")) {
    try {
      return JSON.parse(t);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function parseArgs(raw: string): unknown[] | null {
  const parts = raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const out: unknown[] = [];
  for (const p of parts) {
    if (p.startsWith("[") && p.endsWith("]")) {
      try {
        out.push(JSON.parse(p));
        continue;
      } catch {
        return null;
      }
    }
    const v = parseValue(p);
    if (v === undefined) return null;
    out.push(v);
  }
  return out;
}

function functionNames(files: RepoFile[], source: string): string[] {
  const names = new Set<string>();
  for (const f of files) {
    // Fresh regex per file — global regexes carry lastIndex state.
    const rx = new RegExp(source, "g");
    let m: RegExpExecArray | null;
    let guard = 0;
    while ((m = rx.exec(f.text)) !== null && guard++ < 200) {
      const name = m.slice(1).find((g) => g);
      if (name && !KEYWORDS.has(name)) names.add(name);
    }
  }
  return [...names];
}

const fmtArgs = (args: unknown[]) => args.map((a) => JSON.stringify(a)).join(", ");

export function deriveChecks(taskText: string, files: RepoFile[]): Derived {
  const jsFiles = files.filter((f) => /\.(js|jsx|mjs|cjs)$/.test(f.path));
  const tsFiles = files.filter((f) => /\.(ts|tsx)$/.test(f.path));
  const pyFiles = files.filter((f) => f.path.endsWith(".py"));
  const rbFiles = files.filter((f) => f.path.endsWith(".rb"));
  const phpFiles = files.filter((f) => f.path.endsWith(".php"));

  const jsNames = functionNames([...jsFiles, ...tsFiles], JS_FN.source);
  const pyNames = functionNames(pyFiles, PY_FN.source);
  const rbNames = functionNames(rbFiles, PY_FN.source);
  const phpNames = functionNames(phpFiles, /function\s+([A-Za-z_][\w]*)\s*\(/.source);
  const known = new Set([...jsNames, ...pyNames, ...rbNames, ...phpNames]);

  let language: string | null = null;
  let runnableJs = false;
  if (jsFiles.length > 0) {
    language = "javascript";
    runnableJs = true;
  } else if (tsFiles.length > 0) {
    language = "typescript"; // transpile not bundled in v1 — static gates only
  } else if (pyFiles.length > 0) {
    language = "python"; // remote runner executes, static gates on fallback
  } else if (rbFiles.length > 0) {
    language = "ruby";
  } else if (phpFiles.length > 0) {
    language = "php";
  } else if (files.length > 0) {
    language = files[0].path.split(".").pop() ?? null;
  }

  // Collect call examples per function, in task order.
  const byFn = new Map<string, { args: unknown[]; expected: unknown }[]>();
  const rx = new RegExp(CALL_EXAMPLE.source, "g");
  let m: RegExpExecArray | null;
  let guard = 0;
  while ((m = rx.exec(taskText)) !== null && guard++ < 20) {
    const [, fn, rawArgs, rawExpected] = m;
    if (!known.has(fn)) continue; // example must target a real repo function
    const args = parseArgs(rawArgs);
    const expected = parseValue(rawExpected);
    if (!args || expected === undefined) continue;
    const list = byFn.get(fn) ?? [];
    // De-dupe identical examples.
    if (!list.some((e) => JSON.stringify(e.args) === JSON.stringify(args))) list.push({ args, expected });
    byFn.set(fn, list);
  }

  // First example per function is visible; the rest are hidden twins.
  const tests: AutoTest[] = [];
  let n = 0;
  for (const [fn, examples] of byFn) {
    examples.forEach((e, i) => {
      n += 1;
      tests.push({
        id: `ex-${n}`,
        label:
          i === 0
            ? `${fn}(${fmtArgs(e.args)}) → ${JSON.stringify(e.expected)}`
            : `hidden check on ${fn}`,
        visible: i === 0,
        kind: "call",
        fn,
        args: e.args,
        expected: e.expected,
      });
    });
  }

  return { language, runnableJs, foundFunctions: [...jsNames, ...pyNames, ...rbNames, ...phpNames], tests };
}

/**
 * Heuristic hardcode flag: the function source returns the expected literal
 * without touching its parameters (e.g. `return 5`). Advisory only — it
 * annotates a hidden-test failure, never fails a test by itself.
 */
export function looksHardcoded(fnSource: string, paramNames: string[], expected: unknown): boolean {
  if (typeof expected !== "number" && typeof expected !== "string") return false;
  const lit = JSON.stringify(expected);
  if (!fnSource.includes(lit) && !fnSource.includes(String(expected))) return false;
  // Only the body counts — the declaration line always "mentions" params.
  const brace = fnSource.indexOf("{");
  const arrow = fnSource.indexOf("=>");
  const body =
    brace >= 0 ? fnSource.slice(brace) : arrow >= 0 ? fnSource.slice(arrow + 2) : fnSource;
  const usesParam = paramNames.some((p) => new RegExp(`\\b${p}\\b`).test(body));
  return !usesParam;
}

/* ---------- App tasks (Next.js todo list, websites, APIs…) ---------- */

/** Framework the task names, if any — drives the project-structure gate. */
export type Framework = "nextjs" | "react" | "angular" | "vue" | "express" | "django" | "flask" | null;

const FRAMEWORK_PATTERNS: { fw: Framework; re: RegExp; dep: string; hint: string }[] = [
  { fw: "nextjs", re: /next\.?js/i, dep: "next", hint: "package.json with the \"next\" dependency" },
  { fw: "react", re: /(?<!next\.?)react(?!\s*native)/i, dep: "react", hint: "package.json with the \"react\" dependency" },
  { fw: "angular", re: /angular/i, dep: "@angular/core", hint: "package.json with \"@angular/core\"" },
  { fw: "vue", re: /\bvue\b/i, dep: "vue", hint: "package.json with the \"vue\" dependency" },
  { fw: "express", re: /express/i, dep: "express", hint: "package.json with the \"express\" dependency" },
  { fw: "django", re: /django/i, dep: "django", hint: "requirements.txt / Django project files" },
  { fw: "flask", re: /flask/i, dep: "flask", hint: "requirements.txt / Flask app files" },
];

export function detectFramework(taskText: string): { fw: Framework; dep: string; hint: string } {
  for (const f of FRAMEWORK_PATTERNS) {
    if (f.re.test(taskText)) return f;
  }
  return { fw: null, dep: "", hint: "" };
}

/** Concept → code words that prove it (any one match counts). */
const CONCEPTS: { concept: string; words: string[] }[] = [
  { concept: "add", words: ["add", "create", "new", "push", "append", "insert", "submit"] },
  { concept: "delete", words: ["delete", "remove", "del", "destroy", "clear"] },
  { concept: "toggle", words: ["toggle", "complete", "done", "check", "checked", "finish"] },
  { concept: "edit", words: ["edit", "update", "modify", "rename", "save"] },
  { concept: "list", words: ["map(", ".map", "foreach", "for(", "list", "render", "display", "show"] },
  { concept: "form", words: ["<form", "<input", "<button", "onsubmit", "onchange", "value="] },
  { concept: "state", words: ["usestate", "state", "store", "redux", "context", "signal"] },
  { concept: "persist", words: ["localstorage", "storage", "fetch(", "axios", "api", "database", "sqlite", "mongo", "supabase"] },
  { concept: "route", words: ["<link", "router", "route(", "redirect", "href=", "routermodule", "routerlink", "router-outlet", "routerlinkactive", "routes", "path:", "loadcomponent", "forroot", "forchild"] },
  { concept: "page", words: ["page", "@component", "selector", "template", "templateurl"] },
  { concept: "auth", words: ["login", "signin", "sign-in", "password", "auth", "session", "token"] },
  { concept: "search", words: ["search", "filter", "query", "find("] },
  { concept: "style", words: ["className", "class=", "style=", "css", "tailwind"] },
];

const STOPWORDS = new Set(
  "a,an,the,and,or,for,with,from,that,this,these,those,into,onto,over,under,make,makes,using,use,used,page,app,application,website,site,project,feature,should,must,have,has,will,can,able,also,each,all,any,per,via,when,where,which,while,there,their,them,then,than,its,it,is,are,was,were,been,being,does,did,doing,not,no,yes,if,else,than,too,very,just,only,own,same,such,both,few,more,most,other,some,such,no,nor,too,can,will".split(","),
);

function stripNoise(word: string): string {
  return word.replace(/[<=(]/g, "");
}

function conceptsFor(sentence: string): { concept: string; words: string[] }[] {
  const lower = sentence.toLowerCase();
  const out: { concept: string; words: string[] }[] = [];
  for (const c of CONCEPTS) {
    if (!c.words.some((w) => lower.includes(stripNoise(w)))) continue;
    // "list/show" alone is too generic — needs a sibling noun.
    if (c.concept === "list" && !/(todo|item|task|product|user|data|note|course)/.test(lower)) continue;
    out.push(c);
  }
  return out;
}

/**
 * Task text → requirement checks. Sentences without an actionable concept
 * are skipped (never guessed). Empty result → "unclear" verdict.
 */
export function deriveRequirements(taskText: string): AutoTest[] {
  const sentences = taskText
    .split(/(?:\r?\n|;|(?<=[.!?])\s+|•|- )/g)
    .map((s) => s.trim())
    .filter((s) => s.length > 8);
  const seen = new Set<string>();
  const reqs: AutoTest[] = [];
  let n = 0;
  for (const s of sentences) {
    // One sentence can carry several requirements ("add, delete, toggle").
    for (const hit of conceptsFor(s)) {
      if (seen.has(hit.concept)) continue;
      seen.add(hit.concept);
      n += 1;
      const short = s.length > 90 ? `${s.slice(0, 87)}…` : s;
      reqs.push({
        id: `req-${n}`,
        label: short,
        visible: true,
        kind: "requirement",
        fn: "",
        args: [],
        expected: hit.concept,
        keywords: hit.words,
      });
    }
  }
  return reqs.slice(0, 8);
}

/** Does any repo file contain one of the keywords (case-insensitive)? */
export function findEvidence(files: RepoFile[], keywords: string[]): string | null {
  for (const f of files) {
    // Split camelCase/PascalCase so addTodo matches "add", onDelete "delete".
    const lower = f.text
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .toLowerCase();
    const hit = keywords.find((w) => {
      const clean = w.toLowerCase().replace(/[<=(]/g, "");
      if (clean.length < 2) return false;
      try {
        return new RegExp(`\\b${clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(lower);
      } catch {
        return lower.includes(clean);
      }
    });
    if (hit) return `${f.path} (found "${hit}")`;
  }
  return null;
}

/** Stopword list for future requirement phrasing (kept exported for tests). */
export function isStopword(word: string): boolean {
  return STOPWORDS.has(word.toLowerCase());
}

/* ---------- Click/DOM tasks (vanilla JS interaction) ---------- */

/**
 * A DOM task mentions clicks/buttons AND the repo wires listeners.
 * Expected texts: quoted strings in click-context sentences —
 * e.g. click karo to "Added" dikhe → after clicking, "Added" must appear.
 */
export function deriveClickChecks(taskText: string): { isDomTask: boolean; assertions: string[] } {
  const isDomTask = /click|button|tap|press|dom|addeventlistener|onclick/i.test(taskText);
  const assertions: string[] = [];
  if (!isDomTask) return { isDomTask, assertions };
  const sentences = taskText.split(/(?:\r?\n|;|(?<=[.!?])\s+)/g).map((s) => s.trim());
  for (const s of sentences) {
    if (!/click|button|tap|press|after|then|show|display|dikhe|aana/i.test(s)) continue;
    const quoted = /"([^"]{1,60})"|'([^']{1,60})'/g;
    let m: RegExpExecArray | null;
    let guard = 0;
    while ((m = quoted.exec(s)) !== null && guard++ < 5) {
      const text = (m[1] ?? m[2]).trim();
      if (text && !assertions.includes(text)) assertions.push(text);
    }
  }
  return { isDomTask, assertions: assertions.slice(0, 5) };
}

/* ---------- Topic templates (common tasks, zero HR examples needed) ---------- */

export type TopicReq = { concept: string; label: string; keywords: string[] };

const TOPICS: { topic: string; match: RegExp; reqs: TopicReq[] }[] = [
  {
    topic: "calculator",
    match: /calculat/i,
    reqs: [
      { concept: "add", label: "Addition works", keywords: ["add", "plus", "sum", "+"] },
      { concept: "subtract", label: "Subtraction works", keywords: ["subtract", "minus", "difference", "-"] },
      { concept: "multiply", label: "Multiplication works", keywords: ["multiply", "times", "product", "*"] },
      { concept: "divide", label: "Division works", keywords: ["divide", "quotient", "/"] },
    ],
  },
  {
    topic: "todo",
    match: /to-?do|task list|task manager/i,
    reqs: [
      { concept: "add", label: "Adding items works", keywords: ["add", "create", "new", "push", "append"] },
      { concept: "delete", label: "Deleting items works", keywords: ["delete", "remove", "del"] },
      { concept: "toggle", label: "Complete toggle works", keywords: ["toggle", "complete", "done", "check"] },
      { concept: "list", label: "List displays items", keywords: ["map(", ".map", "list", "render"] },
    ],
  },
  {
    topic: "login",
    match: /login|sign-?in|signin/i,
    reqs: [
      { concept: "form", label: "Login form exists", keywords: ["<form", "<input", "password", "onsubmit"] },
      { concept: "auth", label: "Credential check exists", keywords: ["password", "auth", "verify", "match", "compare"] },
    ],
  },
  {
    topic: "counter",
    match: /counter/i,
    reqs: [
      { concept: "add", label: "Increment works", keywords: ["increment", "++", "+= 1", "count + 1", "plus"] },
      { concept: "delete", label: "Decrement/reset works", keywords: ["decrement", "--", "reset", "= 0"] },
    ],
  },
  {
    topic: "timer",
    match: /timer|stopwatch|clock|countdown/i,
    reqs: [
      { concept: "state", label: "Timer state runs", keywords: ["setinterval", "settimeout", "seconds", "tick"] },
      { concept: "form", label: "Start/stop controls", keywords: ["start", "stop", "pause", "reset", "button"] },
    ],
  },
  {
    topic: "quiz",
    match: /quiz|mcq|question/i,
    reqs: [
      { concept: "list", label: "Questions render", keywords: ["question", "options", "map(", "render"] },
      { concept: "state", label: "Score tracking works", keywords: ["score", "correct", "answer", "result"] },
    ],
  },
  {
    topic: "weather",
    match: /weather/i,
    reqs: [
      { concept: "persist", label: "Weather data fetched", keywords: ["fetch(", "axios", "api", "json"] },
      { concept: "form", label: "City search works", keywords: ["search", "input", "city", "button"] },
      { concept: "list", label: "Weather displays", keywords: ["temp", "humidity", "render", "display", "show"] },
    ],
  },
  {
    topic: "converter",
    match: /conver/i,
    reqs: [
      { concept: "form", label: "Input + convert action", keywords: ["input", "convert", "button", "calculate"] },
      { concept: "multiply", label: "Conversion math works", keywords: ["*", "rate", "multiply", "formula"] },
    ],
  },
];

/** Task text → topic requirements (merged with sentence-derived ones). */
export function deriveTopicRequirements(taskText: string): AutoTest[] {
  const out: AutoTest[] = [];
  let n = 0;
  for (const t of TOPICS) {
    if (!t.match.test(taskText)) continue;
    for (const r of t.reqs) {
      n += 1;
      out.push({
        id: `topic-${n}`,
        label: r.label,
        visible: true,
        kind: "requirement",
        fn: "",
        args: [],
        expected: r.concept,
        keywords: r.keywords,
      });
    }
  }
  return out;
}

/**
 * Calculator execution: standard op names found in code get REAL run tests
 * with known answers — executed proof with zero HR examples.
 */
export function deriveCalculatorTests(foundFunctions: string[]): AutoTest[] {
  const OPS: { names: string[]; args: [number, number]; expected: number }[] = [
    { names: ["add", "sum", "plus"], args: [2, 3], expected: 5 },
    { names: ["subtract", "sub", "minus", "difference"], args: [5, 3], expected: 2 },
    { names: ["multiply", "mul", "times", "product"], args: [2, 3], expected: 6 },
    { names: ["divide", "div", "quotient"], args: [6, 3], expected: 2 },
  ];
  const lower = new Map(foundFunctions.map((f) => [f.toLowerCase(), f]));
  const tests: AutoTest[] = [];
  let n = 0;
  for (const op of OPS) {
    const hit = op.names.map((x) => lower.get(x)).find(Boolean);
    if (!hit) continue;
    n += 1;
    tests.push({
      id: `calc-${n}`,
      label: `${hit}(${op.args.join(", ")}) → ${op.expected}`,
      visible: n === 1,
      kind: "call",
      fn: hit,
      args: op.args,
      expected: op.expected,
    });
  }
  return tests;
}

/* ---------- API endpoint cross-check (backend tasks) ---------- */

export type EndpointDef = { method: string; path: string; handler: string; file: string };

/**
 * Parse endpoint truth: Express (app.get/post/…), Flask/FastAPI
 * (@app.get/post/…), Django (path('x', views.y)).
 */
export function deriveEndpoints(files: RepoFile[]): EndpointDef[] {
  const out: EndpointDef[] = [];
  for (const f of files) {
    const text = f.text;
    // Express: app.get('/users', auth, handler) — LAST identifier is the handler.
    const express = /\b(app|router)\s*\.\s*(get|post|put|patch|delete|all|use)\s*\(\s*['"`]([^'"`]*?)['"`]([\s\S]*?)\)(?=[\s;]|$)/g;
    let m: RegExpExecArray | null;
    let guard = 0;
    while ((m = express.exec(text)) !== null && guard++ < 80) {
      const argsTail = m[4];
      if (m[2] === "use" && !/[A-Za-z_$]/.test(argsTail)) continue; // bare middleware mount
      // Inline arrow/function body — verified by body content, not by name.
      if (argsTail.includes("=>") || /function\s*\(/.test(argsTail)) {
        out.push({ method: m[2].toUpperCase(), path: m[3], handler: "(inline)", file: f.path });
        continue;
      }
      const ids = [...argsTail.matchAll(/([A-Za-z_$][\w$.]*)/g)].map((g) => g[1]).filter((id) => !/^(req|res|next|err|async|await)$/.test(id));
      const handler = ids.length > 0 ? ids[ids.length - 1] : "(inline)";
      out.push({ method: m[2].toUpperCase(), path: m[3], handler, file: f.path });
    }
    // Flask/FastAPI: @app.get('/users') + def handler(
    const deco = /@\s*(?:app|router|api|bp|blueprint)\s*\.\s*(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]*?)['"`]/g;
    guard = 0;
    while ((m = deco.exec(text)) !== null && guard++ < 80) {
      const after = text.slice(m.index + m[0].length, m.index + m[0].length + 300);
      const fn = /def\s+([A-Za-z_][\w]*)\s*\(/.exec(after);
      out.push({ method: m[1].toUpperCase(), path: m[2], handler: fn ? fn[1] : "(inline)", file: f.path });
    }
    // Django: path('users/', views.user_list)
    const django = /\bpath\s*\(\s*['"`]([^'"`]*?)['"`]\s*,\s*([A-Za-z_$][\w$.]*)/g;
    guard = 0;
    while ((m = django.exec(text)) !== null && guard++ < 80) {
      out.push({ method: "ANY", path: m[1], handler: m[2], file: f.path });
    }
  }
  return out;
}

/**
 * Every endpoint needs a real handler behind it — a route pointing at a
 * missing/empty function fails, with the exact method + path named.
 */
export function checkEndpoints(
  files: RepoFile[],
  endpoints: EndpointDef[],
): { id: string; label: string; visible: boolean; passed: boolean; detail?: string }[] {
  if (endpoints.length === 0) {
    return [
      { id: "api-endpoints", label: "API endpoints defined", visible: true, passed: false, detail: "No endpoints found (app.get/post, @app.route, path(…)). Nothing to serve." },
    ];
  }
  const byFile = new Map<string, string>();
  for (const f of files) byFile.set(f.path, f.text);
  const allCode = files.map((f) => f.text).join("\n");

  /** A named handler must be DEFINED (not merely mentioned). */
  function isDefined(name: string): boolean {
    const short = name.split(".").pop() ?? name;
    const esc = short.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(
      `(function\\s+${esc}\\b|(?:const|let|var)\\s+${esc}\\s*=|def\\s+${esc}\\s*\\(|class\\s+${esc}\\b|${esc}\\s*\\([^)]*\\)\\s*(?:{|=>))`,
    ).test(allCode);
  }

  /** An inline arrow handler must contain real logic (not an empty body). */
  function inlineHasLogic(file: string, method: string, path: string): boolean {
    const src = byFile.get(file) ?? "";
    const idx = src.toLowerCase().indexOf(path.toLowerCase());
    if (idx < 0) return false;
    const window = src.slice(idx, idx + 900);
    const arrow = window.indexOf("=>");
    if (arrow < 0) return /return|res\.|response|json|send|render|query|await/.test(window);
    const open = window.indexOf("{", arrow);
    if (open < 0) return window.slice(arrow + 2, arrow + 60).trim().length > 0; // concise body: `=> res.json(x)`
    let depth = 0;
    for (let i = open; i < window.length; i++) {
      if (window[i] === "{") depth += 1;
      else if (window[i] === "}") {
        depth -= 1;
        if (depth === 0) {
          const body = window.slice(open + 1, i).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "").trim();
          return body.length >= 8;
        }
      }
    }
    return false;
  }

  const broken: string[] = [];
  for (const e of endpoints) {
    if (e.handler === "(inline)") {
      if (!inlineHasLogic(e.file, e.method, e.path)) broken.push(`${e.method} ${e.path} (empty handler)`);
      continue;
    }
    if (!isDefined(e.handler)) broken.push(`${e.method} ${e.path} (missing handler "${e.handler}")`);
  }

  if (broken.length === 0) {
    return [
      {
        id: "api-endpoints",
        label: `API endpoints wired (${endpoints.length})`,
        visible: true,
        passed: true,
        detail: endpoints.map((e) => `${e.method} ${e.path || "/"} → ${e.handler}`).join(", "),
      },
    ];
  }
  return [
    {
      id: "api-endpoints",
      label: "API endpoints wired",
      visible: true,
      passed: false,
      detail: `Broken endpoints: ${broken.join("; ")} — calling these fails.`,
    },
  ];
}export type RouteDef = { path: string; target: string; file: string };
export type RoutingMap = {
  routes: RouteDef[];
  links: { to: string; file: string }[];
  hasOutlet: string | null; // file with <router-outlet> / <Outlet> / <RouterView>
};

function fileHas(hay: string, needle: string): boolean {
  return hay.toLowerCase().includes(needle.toLowerCase());
}

/* ---------- Routing cross-check (does the page ACTUALLY change?) ---------- */

/**
 * Parse routing truth from code (framework-agnostic shapes):
 * Angular Routes arrays, React <Route path>, Vue routes, plain href links,
 * and outlets (<router-outlet>, <Outlet>, <RouterView>, <slot>-ish shells).
 */
export function deriveRouting(files: RepoFile[]): RoutingMap {
  const out: RoutingMap = { routes: [], links: [], hasOutlet: null };
  for (const f of files) {
    const text = f.text;
    // Angular: { path: 'home', component: HomeComponent }
    const ngRoute = /\{\s*path\s*:\s*['"`]([^'"`]*?)['"`]\s*,\s*(?:component|loadComponent|loadChildren)\s*:\s*([A-Za-z_$][\w$]*)/g;
    let m: RegExpExecArray | null;
    let guard = 0;
    while ((m = ngRoute.exec(text)) !== null && guard++ < 60) {
      out.routes.push({ path: m[1], target: m[2], file: f.path });
    }
    // Angular redirect: { path: '', redirectTo: '/home' } — a real route too.
    const ngRedirect = /\{\s*path\s*:\s*['"`]([^'"`]*?)['"`]\s*,\s*redirectTo\s*:\s*['"`]([^'"`]*?)['"`]/g;
    guard = 0;
    while ((m = ngRedirect.exec(text)) !== null && guard++ < 20) {
      out.routes.push({ path: m[1], target: `redirect→${m[2]}`, file: f.path });
    }
    // React Router: <Route path="/home" element={<Home />} />
    const reactRoute = /<Route\s+[^>]*path\s*=\s*["'`]([^"'`]*?)["'`][^>]*element\s*=\s*\{?\s*<\s*([A-Za-z_$][\w$]*)/g;
    guard = 0;
    while ((m = reactRoute.exec(text)) !== null && guard++ < 60) {
      out.routes.push({ path: m[1], target: m[2], file: f.path });
    }
    // Vue: { path: '/home', component: Home }
    const vueRoute = /\{\s*path\s*:\s*['"`]([^'"`]*?)['"`]\s*,[^}]*?component\s*:\s*([A-Za-z_$][\w$]*)/g;
    guard = 0;
    while ((m = vueRoute.exec(text)) !== null && guard++ < 60) {
      if (!out.routes.some((r) => r.path === m![1] && r.file === f.path)) {
        out.routes.push({ path: m[1], target: m[2], file: f.path });
      }
    }
    // Links: routerLink="/x", routerLink="['/x']", to="/x", href="/x"
    const linkRe = /(?:routerLink|to|href)\s*=\s*["'`\[]+\/?([^"'`\]}\s]*)/g;
    guard = 0;
    while ((m = linkRe.exec(text)) !== null && guard++ < 80) {
      const to = m[1].split(/[?#]/)[0].replace(/\/$/, "");
      if (to && !/^(https?:|mailto:|tel:|#)/.test(m[1]) && !to.includes("{") && !to.includes("(")) {
        out.links.push({ to, file: f.path });
      }
    }
    if (!out.hasOutlet && (fileHas(text, "<router-outlet") || /<Outlet\s*\/?>/.test(text) || fileHas(text, "<routerview"))) {
      out.hasOutlet = f.path;
    }
  }
  return out;
}

function normPath(p: string): string {
  return p.replace(/^\/+/, "").replace(/\/+$/, "").toLowerCase();
}

/**
 * Every link target must resolve to a defined route ('' / '/' = default),
 * every route needs its component file present, and an outlet must exist —
 * otherwise the page cannot actually change. Returns test-shaped outcomes.
 */
export function checkRouting(
  files: RepoFile[],
  map: RoutingMap,
): { id: string; label: string; visible: boolean; passed: boolean; detail?: string }[] {
  const out: { id: string; label: string; visible: boolean; passed: boolean; detail?: string }[] = [];
  const defined = new Set(map.routes.map((r) => normPath(r.path)));

  // 1. Outlet — no outlet, no page swap. Ever.
  out.push(
    map.hasOutlet
      ? { id: "route-outlet", label: "Router outlet present", visible: true, passed: true, detail: `Found in ${map.hasOutlet}.` }
      : { id: "route-outlet", label: "Router outlet present", visible: true, passed: false, detail: "No <router-outlet> (or equivalent) found — routed pages have nowhere to render, so navigation can't change the page." },
  );

  // 2. Routes defined at all.
  if (map.routes.length === 0) {
    out.push({ id: "route-defs", label: "Routes defined", visible: true, passed: false, detail: "No route definitions found (path → component). Nothing to navigate to." });
    return out;
  }
  out.push({
    id: "route-defs",
    label: `Routes defined (${map.routes.length})`,
    visible: true,
    passed: true,
    detail: map.routes.map((r) => `'${r.path || "/"}' → ${r.target}`).join(", "),
  });

  // 3. Every route's component file must exist in the repo (redirects excluded).
  const missingTargets = map.routes.filter((r) => {
    if (r.target.startsWith("redirect→")) return false;
    const base = r.target.replace(/Component$/, "");
    return !files.some((f) => {
      const low = f.path.toLowerCase();
      return low.includes(r.target.toLowerCase()) || (base && low.includes(base.toLowerCase()));
    });
  });
  out.push(
    missingTargets.length === 0
      ? { id: "route-targets", label: "Route components exist", visible: true, passed: true, detail: "Every route points at a component file in the repo." }
      : {
          id: "route-targets",
          label: "Route components exist",
          visible: true,
          passed: false,
          detail: `These route targets have no file in the repo: ${missingTargets.map((r) => `${r.target} (route '${r.path || "/"}')`).join(", ")} — opening them breaks.`,
        },
  );

  // 4. Every link must resolve to a defined route (typo'd link = dead page).
  const dead = map.links.filter((l) => !defined.has(normPath(l.to)));
  const uniqueDead = [...new Map(dead.map((d) => [`${d.to}@${d.file}`, d])).values()];
  out.push(
    uniqueDead.length === 0
      ? {
          id: "route-links",
          label: map.links.length > 0 ? `Links resolve (${map.links.length})` : "Links resolve",
          visible: true,
          passed: true,
          detail: map.links.length > 0 ? "Every navigation link points at a defined route." : "No in-app links found — nothing broken.",
        }
      : {
          id: "route-links",
          label: "Links resolve to routes",
          visible: true,
          passed: false,
          detail: `Dead navigation — no route for: ${uniqueDead.map((d) => `'${d.to}' in ${d.file}`).join(", ")}. Clicking these changes nothing.`,
        },
  );
  return out;
}

/** Extract a function's full source + param names from a JS file (best-effort). */
export function extractFunction(text: string, fn: string): { source: string; params: string[] } | null {  const patterns = [
    new RegExp(`function\\s+${fn}\\s*\\(([^)]*)\\)\\s*\\{`, "s"),
    new RegExp(`(?:const|let|var)\\s+${fn}\\s*=\\s*(?:async\\s*)?\\(([^)]*)\\)\\s*=>\\s*\\{`, "s"),
    new RegExp(`(?:const|let|var)\\s+${fn}\\s*=\\s*function\\s*\\(([^)]*)\\)\\s*\\{`, "s"),
  ];
  for (const rx of patterns) {
    const m = rx.exec(text);
    if (!m) continue;
    const params = m[1].split(",").map((s) => s.trim()).filter(Boolean);
    // Balanced-brace scan from the opening brace.
    let depth = 0;
    let i = m.index + m[0].length - 1;
    for (; i < text.length; i++) {
      if (text[i] === "{") depth += 1;
      else if (text[i] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    if (depth === 0) return { source: text.slice(m.index, i + 1), params };
  }
  return null;
}
