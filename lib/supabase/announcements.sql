-- LearnHub broadcast announcements: HR publishes text or voice notes,
-- every intern can read/listen. Run once in Supabase SQL Editor
-- (same project as .env.local), after schema.sql / profiles_crm.sql.

-- 1. Announcements table (author name denormalized: no profile join needed)
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT 'HR',
  kind TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'voice')),
  label TEXT NOT NULL DEFAULT 'NOTICE',
  body TEXT,
  audio_path TEXT,
  duration_secs INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS announcements_created_idx
  ON public.announcements (created_at DESC);

-- 2. Private storage bucket for voice notes (webm/opus from MediaRecorder)
INSERT INTO storage.buckets (id, name, public)
VALUES ('announcement-audio', 'announcement-audio', false)
ON CONFLICT (id) DO NOTHING;

-- ---------- RLS ----------
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- Everyone signed in can READ every announcement (interns: view/listen only).
DROP POLICY IF EXISTS "Everyone reads announcements" ON public.announcements;
CREATE POLICY "Everyone reads announcements" ON public.announcements
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Only HR can publish (app gate checks requireHr() too — defense in depth).
DROP POLICY IF EXISTS "HR publish announcements" ON public.announcements;
CREATE POLICY "HR publish announcements" ON public.announcements
  FOR INSERT WITH CHECK (public.is_hr());

-- Only HR can remove.
DROP POLICY IF EXISTS "HR delete announcements" ON public.announcements;
CREATE POLICY "HR delete announcements" ON public.announcements
  FOR DELETE USING (public.is_hr());

-- storage.objects policies for the private audio bucket.
-- HR uploads/deletes; everyone signed in can listen (via signed URLs).
DROP POLICY IF EXISTS "Everyone listens to announcement audio" ON storage.objects;
CREATE POLICY "Everyone listens to announcement audio" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'announcement-audio'
    AND auth.uid() IS NOT NULL
  );
DROP POLICY IF EXISTS "HR upload announcement audio" ON storage.objects;
CREATE POLICY "HR upload announcement audio" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'announcement-audio'
    AND public.is_hr()
  );
DROP POLICY IF EXISTS "HR delete announcement audio" ON storage.objects;
CREATE POLICY "HR delete announcement audio" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'announcement-audio'
    AND public.is_hr()
  );

-- ---------- Realtime: new announcements land instantly on intern screens ----------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'announcements'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.announcements;
  END IF;
END $$;
