-- LearnHub study materials: PDF notes + video lectures per topic.
-- Run once in Supabase SQL Editor (same project as .env.local).
-- Idempotent: safe to re-run.
--
-- What this creates:
--   1. public.materials table (topic -> files/links, HR write, all read)
--   2. public storage bucket "course-materials" (public read, HR write)

-- 1. Materials table
CREATE TABLE IF NOT EXISTS public.materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('pdf', 'video', 'youtube', 'link')),
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  file_path TEXT,
  mime TEXT,
  size_bytes BIGINT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS materials_topic_id_idx ON public.materials (topic_id);

ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read materials" ON public.materials;
CREATE POLICY "Authenticated users can read materials" ON public.materials
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "HR can manage materials" ON public.materials;
CREATE POLICY "HR can manage materials" ON public.materials FOR ALL TO authenticated
  USING (public.is_hr()) WITH CHECK (public.is_hr());

-- 2. Storage bucket (public read so <video> + PDF links play instantly,
--    writes restricted to HR via storage policies below)
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('course-materials', 'course-materials', true, 104857600)
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 104857600;

DROP POLICY IF EXISTS "Public read course materials" ON storage.objects;
CREATE POLICY "Public read course materials" ON storage.objects
  FOR SELECT USING (bucket_id = 'course-materials');

DROP POLICY IF EXISTS "HR can upload course materials" ON storage.objects;
CREATE POLICY "HR can upload course materials" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'course-materials' AND public.is_hr()
  );

DROP POLICY IF EXISTS "HR can update course materials" ON storage.objects;
CREATE POLICY "HR can update course materials" ON storage.objects
  FOR UPDATE TO authenticated USING (
    bucket_id = 'course-materials' AND public.is_hr()
  ) WITH CHECK (
    bucket_id = 'course-materials' AND public.is_hr()
  );

DROP POLICY IF EXISTS "HR can delete course materials" ON storage.objects;
CREATE POLICY "HR can delete course materials" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'course-materials' AND public.is_hr()
  );

-- 3. Confirm it worked
SELECT count(*) AS materials FROM public.materials;
SELECT id, name, public FROM storage.buckets WHERE id = 'course-materials';
