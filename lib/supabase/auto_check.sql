-- LearnHub Auto-Check: system verifies the intern's GitHub repo link against
-- the day's HR tasks (tests derived from the task text, executed in a
-- sandbox). HR does nothing extra — tasks as usual, verdicts are automatic.
-- Run once in Supabase SQL Editor (same project as .env.local).
-- Re-running this file is safe.

-- 1. Verdict columns on the day-level attendance log (repo_url lives here).
ALTER TABLE public.attendance_logs
  ADD COLUMN IF NOT EXISTS check_status TEXT NOT NULL DEFAULT 'unchecked'
    CHECK (check_status IN ('unchecked', 'checking', 'verified', 'failed', 'unclear'));
ALTER TABLE public.attendance_logs
  ADD COLUMN IF NOT EXISTS check_result JSONB;
ALTER TABLE public.attendance_logs
  ADD COLUMN IF NOT EXISTS check_updated_at TIMESTAMPTZ;

-- 2. No new RLS needed: interns already update their own rows
-- ("Interns can update own attendance"), HR already manages all rows
-- ("HR can manage attendance"). New columns inherit those policies.

-- 3. Realtime: verdicts land instantly on intern + HR screens.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'attendance_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance_logs;
  END IF;
END $$;
