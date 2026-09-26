/**
 * Pure XP constants + level helpers (no "use server": client components
 * import these directly — server modules may only export async functions).
 */

export type XpKind = "topic_complete" | "quiz_correct" | "assignment_submit" | "approval_bonus";

export const XP_POINTS: Record<XpKind, number> = {
  topic_complete: 10,
  quiz_correct: 5,
  assignment_submit: 15,
  approval_bonus: 25,
};

export type Level = { name: string; min: number };

export const LEVELS: Level[] = [
  { name: "Platinum", min: 0 },
  { name: "Diamond", min: 50 },
  { name: "Heroic", min: 150 },
  { name: "Master", min: 300 },
  { name: "Grandmaster", min: 600 },
];

export function levelFor(total: number): Level {
  let current = LEVELS[0];
  for (const l of LEVELS) if (total >= l.min) current = l;
  return current;
}

/** Next level target (null when already Master). */
export function nextLevel(total: number): Level | null {
  for (const l of LEVELS) if (total < l.min) return l;
  return null;
}
