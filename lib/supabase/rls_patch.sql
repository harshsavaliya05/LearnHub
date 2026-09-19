-- LearnHub one-time patch: run in Supabase SQL Editor.
-- Fixes "Database blocked this write" on Add Course / Add Chapter / etc.
--
-- Root cause: profiles row kabhi bani hi nahi (auth user trigger se pehle
-- bana tha) aur profiles par INSERT policy thi hi nahi, isliye app ka
-- auto-repair row bana nahi paya -> role 'hr' set nahi hua -> RLS ne har
-- write rok diya. Ye patch wo gap band karta hai (idempotent: dobara
-- chalana safe hai).

-- 1. Users apni khud ki profile row bana saken (signup-trigger miss ho to)
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- 2. Seed tracks (agar pehle run me miss hue hon to)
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

-- 3. Dono HR admins ko promote karo (existing rows ke liye)
UPDATE public.profiles SET role = 'hr'
WHERE email IN ('harshsavaliya@gmail.com', 'uttamlikhiya@gmail.com');
