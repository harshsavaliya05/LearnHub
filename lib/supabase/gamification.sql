-- LearnHub gamification: XP events power the leaderboard + streaks.
-- Run once in Supabase SQL Editor (same project as .env.local).
--
-- XP rules (mirrored in lib/supabase/gamification.ts XP_POINTS):
--   topic_complete    +10  (Mark Complete)
--   quiz_correct       +5  (correct answer, first attempt only)
--   assignment_submit +15  (repo link submitted)
--   approval_bonus    +25  (HR approves the submission)

-- 1. XP ledger: one row per earning event (UNIQUE guard = no double XP).
CREATE TABLE IF NOT EXISTS public.xp_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('topic_complete', 'quiz_correct', 'assignment_submit', 'approval_bonus')),
  ref_id TEXT NOT NULL DEFAULT '',
  points INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT xp_events_one_per_ref UNIQUE (user_id, kind, ref_id)
);
CREATE INDEX IF NOT EXISTS xp_events_user_idx ON public.xp_events (user_id);
CREATE INDEX IF NOT EXISTS xp_events_created_idx ON public.xp_events (created_at DESC);

-- ---------- RLS ----------
ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;

-- Every user reads their own ledger; HR reads everything for the board.
-- (Never open to all authenticated users: rows carry user_ids + history.)
DROP POLICY IF EXISTS "Everyone reads xp events" ON public.xp_events;
CREATE POLICY "Own xp readable, HR reads all" ON public.xp_events
  FOR SELECT USING (auth.uid() = user_id OR public.is_hr());

-- Users earn their own XP; HR may insert the approval bonus for an intern.
DROP POLICY IF EXISTS "Earn own xp or HR bonus" ON public.xp_events;
CREATE POLICY "Earn own xp or HR bonus" ON public.xp_events
  FOR INSERT WITH CHECK (auth.uid() = user_id OR public.is_hr());

-- ---------- Ranked board (every intern, even at 0 XP) ----------
-- SECURITY DEFINER: interns may only read their OWN profile row (RLS), so
-- the board can't join names directly. This function exposes exactly two
-- public-competition fields — intern ID (employee_id) + XP total — nothing
-- private (no names, no emails, no GitHub handles, no IDs beyond row key).
-- A brand-new GitHub sign-in gets a profiles row on first page load
-- (ensureProfileRow), so they appear here at 0 XP automatically.
CREATE OR REPLACE FUNCTION public.leaderboard_board(p_since TIMESTAMPTZ DEFAULT NULL)
RETURNS TABLE (user_id UUID, name TEXT, employee_id TEXT, total BIGINT)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT
    p.id AS user_id,
    COALESCE(NULLIF(p.employee_id, ''), 'ID-' || substr(p.id::text, 1, 4)) AS name,
    p.employee_id AS employee_id,
    COALESCE(SUM(e.points) FILTER (WHERE p_since IS NULL OR e.created_at >= p_since), 0)::BIGINT AS total
  FROM public.profiles p
  LEFT JOIN public.xp_events e ON e.user_id = p.id
  WHERE p.role = 'intern'
  GROUP BY p.id, p.employee_id
  ORDER BY total DESC, name ASC
  LIMIT 200;
$$;

REVOKE ALL ON FUNCTION public.leaderboard_board(TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.leaderboard_board(TIMESTAMPTZ) TO authenticated;

-- ---------- Realtime: the board updates live as XP lands ----------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'xp_events'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.xp_events;
  END IF;
END $$;
