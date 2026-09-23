-- LearnHub Daily Tasks: HR assigns operational day-work to individual
-- interns, revealed at punch-in, reported at punch-out. Run once in
-- Supabase SQL Editor (same project as .env.local).

-- 1. Daily tasks table
CREATE TABLE IF NOT EXISTS public.daily_tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'assigned'
    CHECK (status IN ('assigned', 'in_progress', 'reported', 'missing')),
  progress INTEGER NOT NULL DEFAULT 0
    CHECK (progress >= 0 AND progress <= 100),
  issues TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS daily_tasks_user_date_idx
  ON public.daily_tasks (user_id, date);
CREATE INDEX IF NOT EXISTS daily_tasks_date_idx
  ON public.daily_tasks (date);

-- 2. Optional task PDF attachment (HR uploads a brief/spec PDF instead of
--    typing everything; interns view it). Re-running this file is safe.
ALTER TABLE public.daily_tasks
  ADD COLUMN IF NOT EXISTS pdf_path TEXT;

INSERT INTO storage.buckets (id, name, public)
VALUES ('task-pdfs', 'task-pdfs', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Signed-in users read task PDFs" ON storage.objects;
CREATE POLICY "Signed-in users read task PDFs" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'task-pdfs'
    AND auth.uid() IS NOT NULL
  );
DROP POLICY IF EXISTS "HR upload task PDFs" ON storage.objects;
CREATE POLICY "HR upload task PDFs" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'task-pdfs'
    AND public.is_hr()
  );
DROP POLICY IF EXISTS "HR delete task PDFs" ON storage.objects;
CREATE POLICY "HR delete task PDFs" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'task-pdfs'
    AND public.is_hr()
  );

-- ---------- RLS ----------
ALTER TABLE public.daily_tasks ENABLE ROW LEVEL SECURITY;

-- Interns read their own tasks; HR reads everything.
DROP POLICY IF EXISTS "Own tasks readable, HR reads all" ON public.daily_tasks;
CREATE POLICY "Own tasks readable, HR reads all" ON public.daily_tasks
  FOR SELECT USING (auth.uid() = user_id OR public.is_hr());

-- Only HR can assign tasks (app gate checks isHr() too — defense in depth).
DROP POLICY IF EXISTS "HR assign daily tasks" ON public.daily_tasks;
CREATE POLICY "HR assign daily tasks" ON public.daily_tasks
  FOR INSERT WITH CHECK (public.is_hr());

-- Interns update their own rows (progress + issues at punch-out, app-gated);
-- HR can fix anything.
DROP POLICY IF EXISTS "Own tasks updatable, HR updates all" ON public.daily_tasks;
CREATE POLICY "Own tasks updatable, HR updates all" ON public.daily_tasks
  FOR UPDATE USING (auth.uid() = user_id OR public.is_hr());

-- Only HR can remove a task.
DROP POLICY IF EXISTS "HR delete daily tasks" ON public.daily_tasks;
CREATE POLICY "HR delete daily tasks" ON public.daily_tasks
  FOR DELETE USING (public.is_hr());

-- ---------- Realtime: HR assignments land instantly on intern screens ----------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'daily_tasks'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.daily_tasks;
  END IF;
END $$;
