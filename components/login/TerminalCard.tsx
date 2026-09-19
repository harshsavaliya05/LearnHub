"use client";

import { useEffect, useRef, useState } from "react";

type Tone = "command" | "ok" | "info" | "dim" | "err";

type Line = {
  id: number;
  text: string;
  tone: Tone;
};

const BOOT_LINES: Array<{ text: string; tone: Tone }> = [
  { text: "$ learnhub --version", tone: "command" },
  { text: "learnhub 2.4.1 (x64) · api connected", tone: "dim" },
  { text: "$ learnhub login --sso github", tone: "command" },
  { text: "✓ Authenticated as intern@learnhub", tone: "ok" },
  { text: "→ Syncing courses, assignments, projects… done", tone: "info" },
];

const HELP_TEXT = [
  "Available commands:",
  "  help                 Show this list",
  "  about                What is LearnHub?",
  "  whoami               Who are you here?",
  "  courses              List sample courses",
  "  motivate             Random intern motivation",
  "  echo <text>          Say it back",
  "  date                 Current date & time",
  "  clear                Clear the terminal",
];

const COURSES = [
  "  web-dev-101      HTML · CSS · JavaScript",
  "  dsa-bootcamp     Arrays · Strings · Recursion",
  "  git-and-github   Commits · Branches · Pull requests",
  "  react-projects   Components · Hooks · Mini apps",
];

const MOTIVATION = [
  "“Ship something small today. Consistency beats intensity.”",
  "“Read the error message. Then read it again, slowly.”",
  "“Done is better than perfect. Commit it.”",
  "“Every senior dev was once stuck on a missing semicolon.”",
  "“Learn in public. Your future self will thank you.”",
];

const MAX_LINES = 80;

const toneClass: Record<Tone, string> = {
  command: "text-[#f0f6fc]",
  ok: "text-[#3fb950]",
  info: "text-[#58a6ff]",
  dim: "text-[#6e7681]",
  err: "text-[#ff7b72]",
};

/**
 * Interactive playground terminal: click anywhere and type. A tiny built-in
 * command set (`help`, `courses`, `motivate`, …) makes it a fun timepass —
 * it never touches real auth or data.
 */
export function TerminalCard() {
  const [lines, setLines] = useState<Line[]>(() =>
    BOOT_LINES.map((line, i) => ({ ...line, id: i })),
  );
  const [value, setValue] = useState("");
  const [pastCommands, setPastCommands] = useState<string[]>([]);
  const [recallIndex, setRecallIndex] = useState(-1);

  const idRef = useRef(BOOT_LINES.length);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Keep the latest output in view.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const pushLines = (newLines: Array<{ text: string; tone: Tone }>) => {
    setLines((prev) => {
      const appended = newLines.map((line) => ({ ...line, id: idRef.current++ }));
      const merged = [...prev, ...appended];
      return merged.length > MAX_LINES ? merged.slice(merged.length - MAX_LINES) : merged;
    });
  };

  const runCommand = (raw: string) => {
    const input = raw.trim();
    pushLines([{ text: `$ ${raw}`, tone: "command" }]);
    if (input === "") return;

    setPastCommands((prev) => [...prev, input]);
    setRecallIndex(-1);

    const [cmd, ...rest] = input.split(/\s+/);
    const arg = rest.join(" ");

    switch (cmd.toLowerCase()) {
      case "help":
        pushLines(HELP_TEXT.map((text) => ({ text, tone: "dim" as Tone })));
        break;
      case "about":
        pushLines([
          { text: "LearnHub — Learn. Build. Grow.", tone: "ok" },
          { text: "A technology internship platform: courses, training,", tone: "dim" },
          { text: "assignments and projects in one place.", tone: "dim" },
        ]);
        break;
      case "whoami":
        pushLines([{ text: "intern@learnhub", tone: "ok" }]);
        break;
      case "courses":
        pushLines([
          { text: "Sample track:", tone: "info" },
          ...COURSES.map((text) => ({ text, tone: "dim" as Tone })),
        ]);
        break;
      case "motivate":
        pushLines([
          { text: MOTIVATION[Math.floor(Math.random() * MOTIVATION.length)], tone: "ok" },
        ]);
        break;
      case "echo":
        pushLines([{ text: arg === "" ? "" : arg, tone: "dim" }]);
        break;
      case "date":
        pushLines([{ text: new Date().toString(), tone: "dim" }]);
        break;
      case "learnhub":
        if (arg === "--version") {
          pushLines([{ text: "learnhub 2.4.1 (x64) · api connected", tone: "dim" }]);
        } else if (arg === "login --sso github") {
          pushLines([
            { text: "✓ Authenticated as intern@learnhub", tone: "ok" },
            { text: "→ Syncing courses, assignments, projects… done", tone: "info" },
          ]);
        } else {
          pushLines([
            { text: `Unknown learnhub command: ${arg || "(none)"}`, tone: "err" },
            { text: "Try: learnhub --version", tone: "dim" },
          ]);
        }
        break;
      case "clear":
        setLines([]);
        break;
      case "sudo":
        pushLines([
          { text: "Permission denied: you are already the main character.", tone: "err" },
        ]);
        break;
      case "exit":
      case "quit":
        pushLines([{ text: "There is no escape. Try 'clear' instead.", tone: "info" }]);
        break;
      case "hack":
        pushLines([
          { text: "Initiating elite haxxor sequence… just kidding.", tone: "ok" },
          { text: "Real growth: finish one assignment today.", tone: "dim" },
        ]);
        break;
      default:
        pushLines([
          { text: `Command not found: ${cmd}. Type 'help'.`, tone: "err" },
        ]);
        break;
    }
  };

  const focusInput = () => inputRef.current?.focus();

  return (
    <div
      onClick={focusInput}
      className="cursor-text overflow-hidden rounded-lg border border-[#30363d] bg-[#0d1117] transition-colors focus-within:border-[#1f6feb]"
    >
      <div className="flex items-center gap-2 border-b border-[#21262d] bg-[#161b22] px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden="true">
          <i className="h-3 w-3 rounded-full bg-[#3d444d]" />
          <i className="h-3 w-3 rounded-full bg-[#3d444d]" />
          <i className="h-3 w-3 rounded-full bg-[#3d444d]" />
        </span>
        <span className="ml-1 font-mono text-xs text-[#8b949e]">intern@learnhub — zsh</span>
        <span className="primer-label ml-auto hidden sm:inline-flex">TYPE &lsquo;HELP&rsquo;</span>
      </div>

      <div
        ref={scrollRef}
        role="log"
        aria-live="polite"
        aria-label="Playground terminal output"
        className="h-[230px] overflow-y-auto p-4 font-mono text-[13px] leading-6"
      >
        {lines.map((line) => (
          <p key={line.id} className={toneClass[line.tone]}>
            {line.text === "" ? "\u00A0" : line.text}
          </p>
        ))}
        <form
          className="flex items-center gap-2 text-[#f0f6fc]"
          onSubmit={(e) => {
            e.preventDefault();
            runCommand(value);
            setValue("");
          }}
        >
          <span aria-hidden="true" className="shrink-0">
            $
          </span>
          <input
            ref={inputRef}
            value={value}
            maxLength={120}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Playground terminal input. Type help for commands."
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp") {
                e.preventDefault();
                if (pastCommands.length === 0) return;
                const next = recallIndex === -1 ? pastCommands.length - 1 : Math.max(0, recallIndex - 1);
                setRecallIndex(next);
                setValue(pastCommands[next]);
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                if (recallIndex === -1) return;
                const next = recallIndex + 1;
                if (next >= pastCommands.length) {
                  setRecallIndex(-1);
                  setValue("");
                } else {
                  setRecallIndex(next);
                  setValue(pastCommands[next]);
                }
              }
            }}
            className="w-full bg-transparent font-mono text-[13px] leading-6 text-[#f0f6fc] caret-[#58a6ff] outline-none placeholder:text-[#6e7681]"
            placeholder="type 'help'…"
          />
        </form>
      </div>
    </div>
  );
}