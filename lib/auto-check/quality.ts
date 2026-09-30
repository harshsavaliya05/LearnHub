/**
 * Code-quality scan: cleanliness, performance signals, and extra code.
 * All static + measured — no opinions. Findings are ADVISORY (they ride
 * along with the verdict, they don't flip it): behavior decides pass/fail.
 */

export type QualityFinding = {
  category: "cleanliness" | "performance" | "scope";
  severity: "warn" | "note";
  label: string;
  detail: string;
};

type FnBlock = { name: string; file: string; line: number; body: string };

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split("\n").length;
}

function jsFunctions(text: string): FnBlock[] {
  const out: FnBlock[] = [];
  const re = /(?:function\s+([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>\s*\{)/g;
  let m: RegExpExecArray | null;
  let guard = 0;
  while ((m = re.exec(text)) !== null && guard++ < 100) {
    const name = m[1] ?? m[2];
    let depth = 0;
    let i = m.index + m[0].length - 1;
    for (; i < text.length; i++) {
      if (text[i] === "{") depth += 1;
      else if (text[i] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    if (depth === 0) {
      out.push({ name, file: "", line: lineOf(text, m.index), body: text.slice(m.index, i + 1) });
    }
  }
  return out;
}

function maxNesting(body: string): number {
  // Count brace depth on lines with loop/branch keywords (approximation).
  let depth = 0;
  let max = 0;
  const stripped = body.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "");
  for (const ch of stripped) {
    if (ch === "{") {
      depth += 1;
      max = Math.max(max, depth);
    } else if (ch === "}") depth = Math.max(0, depth - 1);
  }
  return max;
}

function hasNestedLoops(body: string): boolean {
  const loops = (body.match(/\b(for|while)\s*\(/g) ?? []).length;
  return loops >= 2 && maxNesting(body) >= 3;
}

export function scanQuality(files: { path: string; text: string }[]): QualityFinding[] {
  const findings: QualityFinding[] = [];

  for (const f of files) {
    const lines = f.text.split("\n").length;
    if (lines > 500) {
      findings.push({
        category: "cleanliness",
        severity: "note",
        label: `Long file: ${f.path}`,
        detail: `${lines} lines — splitting into smaller modules keeps code readable.`,
      });
    }
    if (/console\.(log|debug|info)\s*\(/.test(f.text)) {
      findings.push({
        category: "cleanliness",
        severity: "note",
        label: `Debug output left in ${f.path}`,
        detail: "console.log found — remove before delivery.",
      });
    }
    if (/\bdebugger\b/.test(f.text)) {
      findings.push({
        category: "cleanliness",
        severity: "warn",
        label: `debugger statement in ${f.path}`,
        detail: "A debugger statement will freeze the page — remove it.",
      });
    }
    const todos = f.text.match(/TODO|FIXME|XXX|HACK/gi) ?? [];
    if (todos.length > 0) {
      findings.push({
        category: "cleanliness",
        severity: "note",
        label: `${todos.length} unfinished marker${todos.length === 1 ? "" : "s"} in ${f.path}`,
        detail: "TODO/FIXME left in delivered code.",
      });
    }

    for (const fn of jsFunctions(f.text)) {
      const fnLines = fn.body.split("\n").length;
      if (fnLines > 50) {
        findings.push({
          category: "cleanliness",
          severity: "warn",
          label: `Long function ${fn.name}() in ${f.path}:${fn.line}`,
          detail: `${fnLines} lines — break it into smaller functions.`,
        });
      }
      if (maxNesting(fn.body) >= 5) {
        findings.push({
          category: "cleanliness",
          severity: "warn",
          label: `Deep nesting in ${fn.name}() (${f.path}:${fn.line})`,
          detail: "5+ nesting levels — flatten with early returns.",
        });
      }
      if (hasNestedLoops(fn.body)) {
        findings.push({
          category: "performance",
          severity: "warn",
          label: `Nested loops in ${fn.name}() (${f.path}:${fn.line})`,
          detail: "Loop inside a loop gets slow fast on big inputs — check if it can be single-pass.",
        });
      }
    }
  }

  // Duplicated blocks: identical 6-line runs across the repo.
  const seen = new Map<string, string>();
  for (const f of files) {
    const lines = f.text.split("\n").map((l) => l.trim()).filter((l) => l && !/^[{}()]+$/.test(l));
    for (let i = 0; i + 6 <= lines.length; i++) {
      const block = lines.slice(i, i + 6).join("\n");
      if (block.length < 60) continue;
      const first = seen.get(block);
      if (first && first !== f.path) {
        findings.push({
          category: "cleanliness",
          severity: "note",
          label: "Duplicated code block",
          detail: `Same 6-line block in ${first} and ${f.path} — extract a shared function.`,
        });
        break;
      }
      if (!first) seen.set(block, f.path);
    }
  }

  // Extra / dead code: defined JS functions never called anywhere.
  // Skipped when NOTHING calls anything (single-function repo = the entry
  // point itself, not dead code).
  const allCode = files.map((f) => f.text).join("\n");
  const defined = new Map<string, string>();
  for (const f of files) {
    for (const fn of jsFunctions(f.text)) {
      if (!defined.has(fn.name)) defined.set(fn.name, f.path);
    }
  }
  const calledAnything = [...defined.keys()].some((name) => {
    const total = (allCode.match(new RegExp(`\\b${name}\\b`, "g")) ?? []).length;
    const defs = (allCode.match(new RegExp(`(function\\s+${name}\\b|(?:const|let|var)\\s+${name}\\s*=)`, "g")) ?? []).length;
    return total - defs >= 1;
  });
  if (calledAnything) {
    for (const [name, file] of defined) {
      const uses = (allCode.match(new RegExp(`\\b${name}\\b`, "g")) ?? []).length;
      const defs = (allCode.match(new RegExp(`(function\\s+${name}\\b|(?:const|let|var)\\s+${name}\\s*=)`, "g")) ?? []).length;
      // Zero mentions outside its own definition = never used anywhere.
      if (uses - defs === 0) {
        findings.push({
          category: "scope",
          severity: "note",
          label: `Possibly extra code: ${name}() in ${file}`,
          detail: "Defined but never called — dead code or beyond the task scope.",
        });
      }
    }
  }

  return findings.slice(0, 12);
}
