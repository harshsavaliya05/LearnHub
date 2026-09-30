/**
 * Optional semantic judge: when an LLM key exists, an AI reviewer reads the
 * task + code and returns structured findings for ANY stack. Without a key
 * the whole system works exactly as before (deterministic only).
 *
 * Honesty rule (enforced in run.ts): the judge is ADVISORY. It can add
 * notes, but it can never flip an executed/static verdict — a probabilistic
 * model must not overrule measured proof.
 */

export type JudgeFinding = {
  severity: "issue" | "note";
  label: string;
  detail: string;
};

function apiKey(): string | null {
  return (
    process.env.OPENAI_API_KEY ||
    process.env.ANTHROPIC_API_KEY ||
    process.env.GEMINI_API_KEY ||
    null
  );
}

function endpoint(): { url: string; auth: string; model: string } | null {
  if (process.env.OPENAI_API_KEY) {
    return {
      url: process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1/chat/completions",
      auth: `Bearer ${process.env.OPENAI_API_KEY}`,
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
    };
  }
  // Anthropic + Gemini need different shapes — declared unsupported for now
  // rather than half-working. Only OpenAI-compatible endpoints are served.
  return null;
}

const SYSTEM = `You review an intern's repo against a task. Reply ONLY with JSON:
{"findings":[{"severity":"issue"|"note","label":"short","detail":"one line"}]}
Rules: flag ONLY concrete mismatches with the task (missing feature, wrong behavior, crash risk). NEVER flag a different-but-correct method. Max 5 findings. Empty array when everything matches.`;

export async function semanticJudge(
  taskText: string,
  files: { path: string; text: string }[],
): Promise<{ available: boolean; findings: JudgeFinding[]; error?: string }> {
  if (!apiKey() || !endpoint()) return { available: false, findings: [] };
  const ep = endpoint()!;
  const code = files
    .slice(0, 8)
    .map((f) => `--- ${f.path} ---\n${f.text.slice(0, 6000)}`)
    .join("\n\n")
    .slice(0, 24000);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch(ep.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: ep.auth },
      body: JSON.stringify({
        model: ep.model,
        temperature: 0,
        max_tokens: 800,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `TASK:\n${taskText.slice(0, 2000)}\n\nCODE:\n${code}` },
        ],
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) return { available: true, findings: [], error: `AI review unavailable (HTTP ${res.status}).` };
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = body.choices?.[0]?.message?.content ?? "";
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end <= start) return { available: true, findings: [], error: "AI review unreadable." };
    const parsed = JSON.parse(text.slice(start, end + 1)) as { findings?: JudgeFinding[] };
    const findings = (parsed.findings ?? [])
      .filter((f) => f && (f.severity === "issue" || f.severity === "note") && f.label && f.detail)
      .slice(0, 5);
    return { available: true, findings };
  } catch {
    return { available: true, findings: [], error: "AI review timed out." };
  } finally {
    clearTimeout(timer);
  }
}
