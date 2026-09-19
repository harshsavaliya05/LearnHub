-- LearnHub Course Management schema (Supabase PostgreSQL)
-- Run this in Supabase SQL Editor (project linked via .env.local).
-- Service-role key is never needed in the repo; run with the dashboard.
--
-- Tables: profiles, courses, chapters, topics, quizzes, assignments
-- Roles: 'hr' (write) vs 'intern' (read-only). Enforced by RLS + app gate.

-- 1. Profiles (role separation, 1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  role TEXT NOT NULL CHECK (role IN ('hr', 'intern')) DEFAULT 'intern',
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Courses (language / technology tracks)
CREATE TABLE IF NOT EXISTS public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Chapters (course sections, ordered)
CREATE TABLE IF NOT EXISTS public.chapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  order_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Topics (lessons, ordered under a chapter)
CREATE TABLE IF NOT EXISTS public.topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id UUID NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  content TEXT,
  order_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Quizzes (MCQ tasks per topic)
CREATE TABLE IF NOT EXISTS public.quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_option INT NOT NULL DEFAULT 0,
  explanation TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Code assignments (coding tasks per topic)
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  starter_code TEXT,
  reference_links TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-create a profile row on signup (default role 'intern')
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name'),
    NEW.raw_user_meta_data->>'avatar_url',
    'intern'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Helpful indexes
CREATE INDEX IF NOT EXISTS chapters_course_id_idx ON public.chapters (course_id, order_index);
CREATE INDEX IF NOT EXISTS topics_chapter_id_idx ON public.topics (chapter_id, order_index);
CREATE INDEX IF NOT EXISTS quizzes_topic_id_idx ON public.quizzes (topic_id);
CREATE INDEX IF NOT EXISTS assignments_topic_id_idx ON public.assignments (topic_id);

-- Keep courses.updated_at fresh
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS courses_touch_updated_at ON public.courses;
CREATE TRIGGER courses_touch_updated_at
  BEFORE UPDATE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

-- HR check as a SECURITY DEFINER function (bypasses RLS, so policies that
-- call it never recurse — a policy ON profiles must never SELECT FROM
-- profiles directly, Postgres aborts that with "infinite recursion").
CREATE OR REPLACE FUNCTION public.is_hr()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'hr');
$$;

GRANT EXECUTE ON FUNCTION public.is_hr() TO authenticated;

-- profiles: user reads own row; HR reads all; user updates own row
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "HR reads all profiles" ON public.profiles;
CREATE POLICY "HR reads all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.is_hr());

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- Content tables: all authenticated users can read
DROP POLICY IF EXISTS "Authenticated users can read courses" ON public.courses;
CREATE POLICY "Authenticated users can read courses" ON public.courses FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Authenticated users can read chapters" ON public.chapters;
CREATE POLICY "Authenticated users can read chapters" ON public.chapters FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Authenticated users can read topics" ON public.topics;
CREATE POLICY "Authenticated users can read topics" ON public.topics FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Authenticated users can read quizzes" ON public.quizzes;
CREATE POLICY "Authenticated users can read quizzes" ON public.quizzes FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Authenticated users can read assignments" ON public.assignments;
CREATE POLICY "Authenticated users can read assignments" ON public.assignments FOR SELECT TO authenticated USING (true);

-- Content tables: only HR can write (via is_hr() — no recursion)
DROP POLICY IF EXISTS "HR can manage courses" ON public.courses;
CREATE POLICY "HR can manage courses" ON public.courses FOR ALL TO authenticated
  USING (public.is_hr()) WITH CHECK (public.is_hr());
DROP POLICY IF EXISTS "HR can manage chapters" ON public.chapters;
CREATE POLICY "HR can manage chapters" ON public.chapters FOR ALL TO authenticated
  USING (public.is_hr()) WITH CHECK (public.is_hr());
DROP POLICY IF EXISTS "HR can manage topics" ON public.topics;
CREATE POLICY "HR can manage topics" ON public.topics FOR ALL TO authenticated
  USING (public.is_hr()) WITH CHECK (public.is_hr());
DROP POLICY IF EXISTS "HR can manage quizzes" ON public.quizzes;
CREATE POLICY "HR can manage quizzes" ON public.quizzes FOR ALL TO authenticated
  USING (public.is_hr()) WITH CHECK (public.is_hr());
DROP POLICY IF EXISTS "HR can manage assignments" ON public.assignments;
CREATE POLICY "HR can manage assignments" ON public.assignments FOR ALL TO authenticated
  USING (public.is_hr()) WITH CHECK (public.is_hr());

-- Study materials: PDF notes + video lectures per topic
CREATE TABLE IF NOT EXISTS public.materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('pdf', 'video', 'youtube', 'link')),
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

-- Storage bucket for uploads (public read, HR write)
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

-- Seed: default language tracks (idempotent)
INSERT INTO public.courses (title, slug, description, icon) VALUES
  ('HTML', 'html', 'Structure the web with semantic markup and forms.', 'html'),
  ('CSS', 'css', 'Style layouts with flexbox, grid and responsive design.', 'css'),
  ('JavaScript', 'javascript', 'Functions, events, promises and async patterns.', 'js'),
  ('TypeScript', 'typescript', 'Typed JavaScript for safer, scalable apps.', 'ts'),
  ('Node.js', 'nodejs', 'Server-side JavaScript, APIs and tooling.', 'node'),
  ('React', 'react', 'Components, hooks and mini apps.', 'react'),
  ('Angular', 'angular', 'Standalone components, signals and enterprise apps.', 'angular'),
  ('Python', 'python', 'Scripting, data handling and backend basics.', 'python')
ON CONFLICT (slug) DO NOTHING;

-- Promote the HR admins (run after each HR user signs in once)
UPDATE public.profiles SET role = 'hr'
WHERE email IN ('harshsavaliya@gmail.com', 'uttamlikhiya@gmail.com');
