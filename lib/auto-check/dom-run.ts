/** Execute intern JS against a mini-DOM and actually click things. */

import vm from "node:vm";

import { MiniDocument, MiniElement } from "./dom";

const TIMEOUT_MS = 3000;

function extractBody(html: string): string {
  const m = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html);
  return m ? m[1].replace(/<script[\s\S]*?<\/script>/gi, "") : "";
}

function allElements(root: MiniElement): MiniElement[] {
  const out: MiniElement[] = [];
  const walk = (n: MiniElement) => {
    for (const c of n.children) {
      if (c.tagName === "#TEXT") continue;
      out.push(c);
      walk(c);
    }
  };
  walk(root);
  return out;
}

export type DomRun = {
  loaded: boolean;
  loadError?: string;
  clickables: number;
  changed: boolean;
  before: string;
  after: string;
};

/**
 * Load index.html body (if any) + all JS files into one context, then click
 * every clickable element and report whether the page actually changed.
 */
export function runDomInteraction(
  files: { path: string; text: string }[],
  maxClicks = 12,
): DomRun {
  const doc = new MiniDocument();
  const htmlFile =
    files.find((f) => /(^|\/)index\.html$/.test(f.path)) ?? files.find((f) => f.path.endsWith(".html"));
  if (htmlFile) doc.body.innerHTML = extractBody(htmlFile.text);

  const printed: string[] = [];
  const sandbox: Record<string, unknown> = {
    document: doc,
    window: { document: doc },
    console: {
      log: (...a: unknown[]) => { printed.push(a.map(String).join(" ")); },
      error: () => {},
      warn: () => {},
    },
  };
  const js = files
    .filter((f) => /\.(js|jsx|mjs|cjs)$/.test(f.path))
    .map((f) => `\n/* ---- ${f.path} ---- */\n${f.text}`)
    .join("\n");
  if (!js.trim()) return { loaded: false, loadError: "No JavaScript files in the repo.", clickables: 0, changed: false, before: "", after: "" };

  try {
    const ctx = vm.createContext(sandbox);
    vm.runInContext(
      `"use strict";\nconst process=undefined,require=undefined,module=undefined,fetch=undefined,setTimeout=undefined,setInterval=undefined;\n${js}`,
      ctx,
      { timeout: TIMEOUT_MS },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { loaded: false, loadError: msg.replace(/\s+/g, " ").slice(0, 200), clickables: 0, changed: false, before: "", after: "" };
  }

  const before = doc.textSnapshot;
  const beforeCount = allElements(doc).length;
  let clicked = 0;
  // Re-query after every click — the DOM may re-render.
  for (let round = 0; round < maxClicks; round++) {
    const els = allElements(doc);
    const target = els.find(
      (el) =>
        (el.listeners.get("click")?.length ?? 0) > 0 ||
        ["BUTTON", "A"].includes(el.tagName) ||
        (el.tagName === "INPUT" && ["button", "submit", "checkbox", "radio"].includes((el.attrs.get("type") ?? "").toLowerCase())),
    );
    if (!target) break;
    // Don't click the same node twice — mark it.
    if (target.attrs.get("data-ac-clicked") === "1") {
      const others = els.filter(
        (el) =>
          el.attrs.get("data-ac-clicked") !== "1" &&
          ((el.listeners.get("click")?.length ?? 0) > 0 || ["BUTTON", "A"].includes(el.tagName)),
      );
      if (others.length === 0) break;
      others[0].attrs.set("data-ac-clicked", "1");
      others[0].click();
    } else {
      target.attrs.set("data-ac-clicked", "1");
      target.click();
    }
    clicked += 1;
  }
  const after = doc.textSnapshot;
  const afterCount = allElements(doc).length;
  return {
    loaded: true,
    clickables: clicked,
    changed: after !== before || afterCount !== beforeCount,
    before: before.slice(0, 300),
    after: after.slice(0, 300),
  };
}
