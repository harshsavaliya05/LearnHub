-- LearnHub fix: "Database blocked this write" / "infinite recursion detected
-- in policy for relation profiles". Run once in Supabase SQL Editor.
--
-- Root cause: the old HR policies SELECTed FROM profiles from inside a
-- policy ON profiles. Postgres aborts that with infinite recursion, so
-- every role lookup, every repair and every course/chapter write failed.
-- The fix moves the HR check into a SECURITY DEFINER function (bypasses
-- RLS, no recursion) and points every policy at it. Idempotent: safe to
-- re-run.

-- 1. Recursion-free HR check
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

-- 2. profiles policies (drop + recreate against is_hr())
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "HR reads all profiles" ON public.profiles;
CREATE POLICY "HR reads all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.is_hr());

DROP POLICY IF EXISTS "Users update own profile (no role change)" ON public.profiles;
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- 3. Content-table write policies (drop + recreate against is_hr())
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

-- 4. Seed tracks (fills the empty grid if the first run missed them)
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

-- 5. Promote both HR admins (repairs rows stuck on 'intern')
UPDATE public.profiles SET role = 'hr'
WHERE email IN ('harshsavaliya@gmail.com', 'uttamlikhiya@gmail.com');

-- 6. Confirm it worked (both queries must return rows, roles must be 'hr')
SELECT email, role FROM public.profiles
WHERE email IN ('harshsavaliya@gmail.com', 'uttamlikhiya@gmail.com');
SELECT count(*) AS courses FROM public.courses;
