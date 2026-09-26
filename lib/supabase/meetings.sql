-- LearnHub video meetings via Google Meet links.
-- HR creates the meeting on meet.google.com and pastes the link here;
-- interns join with one click (new tab — Google blocks iframe embeds).
-- Run once in Supabase SQL Editor (same project as .env.local).

CREATE TABLE IF NOT EXISTS public.meetings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  room TEXT NOT NULL UNIQUE,
  scheduled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS meetings_scheduled_idx
  ON public.meetings (scheduled_at DESC);

-- Migration for existing databases (safe to re-run): Google Meet link.
ALTER TABLE public.meetings ADD COLUMN IF NOT EXISTS meet_url TEXT;

-- ---------- RLS ----------
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;

-- Everyone signed in can see + join meetings.
DROP POLICY IF EXISTS "Signed-in users read meetings" ON public.meetings;
CREATE POLICY "Signed-in users read meetings" ON public.meetings
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Only HR can schedule / remove meetings (app gate checks isHr() too).
DROP POLICY IF EXISTS "HR manage meetings" ON public.meetings;
CREATE POLICY "HR manage meetings" ON public.meetings
  FOR ALL USING (public.is_hr()) WITH CHECK (public.is_hr());
