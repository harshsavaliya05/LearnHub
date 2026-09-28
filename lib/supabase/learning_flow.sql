-- LearnHub learning flow: topic completion, single-attempt quizzes,
-- assignment PDF submissions. Run once in Supabase SQL Editor
-- (same project as .env.local), after schema.sql / profiles_crm.sql.

-- 1. Topic completion (one row per intern per topic)
CREATE TABLE IF NOT EXISTS public.topic_progress (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, topic_id)
);
CREATE INDEX IF NOT EXISTS topic_progress_user_idx ON public.topic_progress (user_id);
CREATE INDEX IF NOT EXISTS topic_progress_topic_idx ON public.topic_progress (topic_id);

-- 2. Quiz attempts: SINGLE attempt enforced by UNIQUE(user_id, quiz_id).
-- No UPDATE/DELETE policy for interns on purpose: answer can't change, no retry.
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  selected_option INTEGER NOT NULL,
  is_correct BOOLEAN NOT NULL DEFAULT false,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, quiz_id)
);
CREATE INDEX IF NOT EXISTS quiz_attempts_user_idx ON public.quiz_attempts (user_id);
CREATE INDEX IF NOT EXISTS quiz_attempts_topic_idx ON public.quiz_attempts (topic_id);

-- 3. Assignment submissions (one live row per intern per assignment;
-- resubmit replaces the entry until HR reviews it).
-- New flow: intern submits a GitHub repo link (no PDF uploads — keeps the
-- site light). file_path/file_name stay for legacy PDF rows (read-only).
CREATE TABLE IF NOT EXISTS public.assignment_submissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted', 'reviewed', 'needs_changes')),
  feedback TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  UNIQUE (user_id, assignment_id)
);
-- Migration for existing databases (safe to re-run): repo-link flow.
ALTER TABLE public.assignment_submissions ADD COLUMN IF NOT EXISTS repo_url TEXT;
ALTER TABLE public.assignment_submissions ALTER COLUMN file_path DROP NOT NULL;
ALTER TABLE public.assignment_submissions ALTER COLUMN file_name DROP NOT NULL;
CREATE INDEX IF NOT EXISTS assignment_submissions_user_idx ON public.assignment_submissions (user_id);
CREATE INDEX IF NOT EXISTS assignment_submissions_assignment_idx ON public.assignment_submissions (assignment_id);
CREATE INDEX IF NOT EXISTS assignment_submissions_status_idx ON public.assignment_submissions (status);

-- 4. Private storage bucket for assignment PDFs
INSERT INTO storage.buckets (id, name, public)
VALUES ('assignment-pdfs', 'assignment-pdfs', false)
ON CONFLICT (id) DO NOTHING;

-- ---------- RLS ----------
ALTER TABLE public.topic_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;

-- topic_progress
DROP POLICY IF EXISTS "Users read own topic progress" ON public.topic_progress;
CREATE POLICY "Users read own topic progress" ON public.topic_progress
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users mark own topics" ON public.topic_progress;
CREATE POLICY "Users mark own topics" ON public.topic_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users unmark own topics" ON public.topic_progress;
CREATE POLICY "Users unmark own topics" ON public.topic_progress
  FOR DELETE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "HR read all topic progress" ON public.topic_progress;
CREATE POLICY "HR read all topic progress" ON public.topic_progress
  FOR SELECT USING (public.is_hr());

-- quiz_attempts (NO update/delete for interns = locked after submit)
DROP POLICY IF EXISTS "Users read own quiz attempts" ON public.quiz_attempts;
CREATE POLICY "Users read own quiz attempts" ON public.quiz_attempts
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users submit own quiz attempts" ON public.quiz_attempts;
CREATE POLICY "Users submit own quiz attempts" ON public.quiz_attempts
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "HR read all quiz attempts" ON public.quiz_attempts;
CREATE POLICY "HR read all quiz attempts" ON public.quiz_attempts
  FOR SELECT USING (public.is_hr());

-- assignment_submissions
DROP POLICY IF EXISTS "Users read own submissions" ON public.assignment_submissions;
CREATE POLICY "Users read own submissions" ON public.assignment_submissions
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users insert own submissions" ON public.assignment_submissions;
CREATE POLICY "Users insert own submissions" ON public.assignment_submissions
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users resubmit own submissions" ON public.assignment_submissions;
CREATE POLICY "Users resubmit own submissions" ON public.assignment_submissions
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "HR manage all submissions" ON public.assignment_submissions;
CREATE POLICY "HR manage all submissions" ON public.assignment_submissions
  FOR ALL USING (public.is_hr()) WITH CHECK (public.is_hr());

-- storage.objects policies for the private bucket.
-- Files live under "<user_id>/<assignment_id>/<file>" so the folder check = owner.
DROP POLICY IF EXISTS "Users read own assignment pdfs" ON storage.objects;
CREATE POLICY "Users read own assignment pdfs" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'assignment-pdfs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
DROP POLICY IF EXISTS "Users upload own assignment pdfs" ON storage.objects;
CREATE POLICY "Users upload own assignment pdfs" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'assignment-pdfs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
DROP POLICY IF EXISTS "Users replace own assignment pdfs" ON storage.objects;
CREATE POLICY "Users replace own assignment pdfs" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'assignment-pdfs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    -- No bait-and-switch: files under a reviewed submission are frozen.
    AND NOT EXISTS (
      SELECT 1 FROM public.assignment_submissions s
      WHERE s.user_id = auth.uid()
        AND s.assignment_id::text = (storage.foldername(name))[2]
        AND s.status = 'reviewed'
    )
  ) WITH CHECK (
    bucket_id = 'assignment-pdfs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
DROP POLICY IF EXISTS "Users delete own assignment pdfs" ON storage.objects;
CREATE POLICY "Users delete own assignment pdfs" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'assignment-pdfs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    -- Reviewed evidence can't be silently removed by the owner.
    AND NOT EXISTS (
      SELECT 1 FROM public.assignment_submissions s
      WHERE s.user_id = auth.uid()
        AND s.assignment_id::text = (storage.foldername(name))[2]
        AND s.status = 'reviewed'
    )
  );
DROP POLICY IF EXISTS "HR read all assignment pdfs" ON storage.objects;
CREATE POLICY "HR read all assignment pdfs" ON storage.objects
  FOR SELECT USING (bucket_id = 'assignment-pdfs' AND public.is_hr());
