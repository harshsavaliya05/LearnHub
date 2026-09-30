/**
 * Minimal DOM shim for executing intern JS with click interaction.
 * Supports what day-tasks actually use: ids, classes, listeners, click(),
 * innerHTML/textContent/value, bubbling. Not a browser — a test harness.
 */

export type Listener = (e: MiniEvent) => void;

export class MiniEvent {
  type: string;
  target: MiniElement | null = null;
  currentTarget: MiniElement | null = null;
  defaultPrevented = false;
  propagationStopped = false;
  constructor(type: string) {
    this.type = type;
  }
  preventDefault() {
    this.defaultPrevented = true;
  }
  stopPropagation() {
    this.propagationStopped = true;
  }
}

export class MiniElement {
  tagName: string;
  children: MiniElement[] = [];
  parent: MiniElement | null = null;
  attrs = new Map<string, string>();
  listeners = new Map<string, Listener[]>();
  text = "";
  value = "";
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  get id(): string {
    return this.attrs.get("id") ?? "";
  }
  set id(v: string) {
    this.attrs.set("id", v);
  }
  get className(): string {
    return this.attrs.get("class") ?? "";
  }
  set className(v: string) {
    this.attrs.set("class", v);
  }
  get classList() {
    const el = this;
    const list = () => el.className.split(/\s+/).filter(Boolean);
    return {
      add: (...c: string[]) => { el.className = [...new Set([...list(), ...c])].join(" "); },
      remove: (...c: string[]) => { el.className = list().filter((x) => !c.includes(x)).join(" "); },
      toggle: (c: string) => {
        const l = list();
        el.className = l.includes(c) ? l.filter((x) => x !== c).join(" ") : [...l, c].join(" ");
        return el.className.split(/\s+/).includes(c);
      },
      contains: (c: string) => list().includes(c),
    };
  }

  get textContent(): string {
    if (this.tagName === "#TEXT") return this.text;
    return this.children.map((c) => c.textContent).join("") + this.text;
  }
  set textContent(v: string) {
    this.children = [];
    this.text = String(v);
  }

  get innerHTML(): string {
    return this.children.map((c) => c.outerHTML).join("") + escapeHtml(this.text);
  }
  set innerHTML(html: string) {
    this.children = [];
    this.text = "";
    parseHTML(String(html), this);
  }
  get outerHTML(): string {
    if (this.tagName === "#TEXT") return escapeHtml(this.text);
    const attrs = [...this.attrs.entries()].map(([k, v]) => ` ${k}="${v}"`).join("");
    return `<${this.tagName.toLowerCase()}${attrs}>${this.innerHTML}</${this.tagName.toLowerCase()}>`;
  }

  appendChild(child: MiniElement): MiniElement {
    child.parent = this;
    this.children.push(child);
    return child;
  }
  remove(): void {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }

  addEventListener(type: string, fn: unknown): void {
    if (typeof fn !== "function") return;
    const list = this.listeners.get(type) ?? [];
    list.push(fn as Listener);
    this.listeners.set(type, list);
  }
  removeEventListener(type: string, fn: unknown): void {
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(type, list.filter((f) => f !== fn));
  }

  click(): void {
    this.dispatchEvent(new MiniEvent("click"));
  }
  dispatchEvent(e: MiniEvent): void {
    e.target = e.target ?? this;
    let node: MiniElement | null = this;
    while (node && !e.propagationStopped) {
      e.currentTarget = node;
      const list = [...(node.listeners.get(e.type) ?? [])];
      for (const fn of list) {
        try {
          fn.call(node, e);
        } catch {
          /* handler errors surface via behavior, not crashes */
        }
        if (e.propagationStopped) break;
      }
      node = node.parent;
    }
  }

  matches(sel: string): boolean {
    const s = sel.trim();
    if (!s) return false;
    if (s.startsWith("#")) return this.id === s.slice(1);
    if (s.startsWith(".")) return this.className.split(/\s+/).includes(s.slice(1));
    const dot = s.indexOf(".");
    if (dot > 0) {
      return (
        this.tagName === s.slice(0, dot).toUpperCase() &&
        this.className.split(/\s+/).includes(s.slice(dot + 1))
      );
    }
    if (/^[a-zA-Z][\w-]*$/.test(s)) return this.tagName === s.toUpperCase();
    const attr = /^\[(\w[\w-]*)(?:=["']?([^"'\]]*)["']?)?\]$/.exec(s);
    if (attr) {
      const v = this.attrs.get(attr[1]);
      return attr[2] === undefined ? v !== undefined : v === attr[2];
    }
    return false;
  }

  querySelectorAll(sel: string): MiniElement[] {
    const parts = sel.split(/\s*,\s*/);
    const out: MiniElement[] = [];
    for (const part of parts) {
      const chain = part.split(/\s+/).filter(Boolean);
      const walk = (node: MiniElement, depth: number) => {
        for (const child of node.children) {
          if (child.tagName === "#TEXT") continue;
          if (child.matches(chain[depth])) {
            if (depth === chain.length - 1) out.push(child);
            else walk(child, depth + 1);
          }
          walk(child, depth);
        }
      };
      walk(this, 0);
    }
    return [...new Set(out)];
  }
  querySelector(sel: string): MiniElement | null {
    return this.querySelectorAll(sel)[0] ?? null;
  }
  getElementById(id: string): MiniElement | null {
    return this.querySelector(`#${id}`);
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const VOID = new Set(["INPUT", "IMG", "BR", "HR", "META", "LINK"]);

/** Flat-tag HTML parser (nested one level deep is enough for test pages). */
export function parseHTML(html: string, parent: MiniElement): void {
  const re = /<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<>]+)/g;
  const stack: MiniElement[] = [parent];
  let m: RegExpExecArray | null;
  let guard = 0;
  while ((m = re.exec(html)) !== null && guard++ < 2000) {
    if (m[4] !== undefined) {
      const t = m[4];
      if (t.trim()) {
        const node = new MiniElement("#TEXT");
        node.text = t;
        stack[stack.length - 1].appendChild(node);
      }
      continue;
    }
    const closing = m[1] === "/";
    const tag = m[2].toUpperCase();
    if (closing) {
      if (stack.length > 1 && stack[stack.length - 1].tagName === tag) stack.pop();
      continue;
    }
    const el = new MiniElement(tag);
    const attrRe = /([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let a: RegExpExecArray | null;
    let aguard = 0;
    while ((a = attrRe.exec(m[3] ?? "")) !== null && aguard++ < 40) {
      el.attrs.set(a[1].toLowerCase(), a[2] ?? a[3] ?? a[4] ?? "");
    }
    stack[stack.length - 1].appendChild(el);
    if (!VOID.has(tag)) stack.push(el);
  }
}

export class MiniDocument extends MiniElement {
  body: MiniElement;
  constructor() {
    super("#DOCUMENT");
    this.body = new MiniElement("BODY");
    this.appendChild(this.body);
  }
  createElement(tag: string): MiniElement {
    return new MiniElement(tag);
  }
  override querySelectorAll(sel: string): MiniElement[] {
    return this.body.querySelectorAll(sel);
  }
  override querySelector(sel: string): MiniElement | null {
    return this.body.querySelector(sel);
  }
  override getElementById(id: string): MiniElement | null {
    return this.body.getElementById(id);
  }
  get textSnapshot(): string {
    return this.body.textContent.replace(/\s+/g, " ").trim();
  }
}
