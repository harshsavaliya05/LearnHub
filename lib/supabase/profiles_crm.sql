-- LearnHub Profile & Intern Management (Supabase PostgreSQL)
-- Run this in Supabase SQL Editor AFTER schema.sql + attendance.sql.
-- Safe to re-run (all statements are IF NOT EXISTS / upserts).
--
-- Adds: extended profile columns (LearnHub info + CRM fields + GitHub cache),
-- projects, certificates, enrollments tables + RLS.

-- 1. Extended profile columns
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS location TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bio TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS skills TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS learning_goals TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_tech TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS education TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS college TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS degree TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS grad_year INT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS linkedin_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS portfolio_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS resume_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS emergency_contact TEXT;

-- CRM fields (HR-managed)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
  CHECK (status IN ('pending', 'active', 'completed', 'inactive'));
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS department TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS batch TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS mentor TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS assigned_hr UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS employee_id TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS designation TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;

-- GitHub identity cache (read-only in app, synced from OAuth metadata)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS github_username TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS github_id TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS github_url TEXT;

-- 2. Projects (intern-owned portfolio)
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  technologies TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('planned', 'in_progress', 'completed')),
  start_date DATE,
  end_date DATE,
  repo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS projects_user_idx ON public.projects (user_id);

-- 3. Certificates (HR-awarded, intern-readable)
CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_name TEXT NOT NULL,
  completion_date DATE NOT NULL DEFAULT CURRENT_DATE,
  certificate_id TEXT NOT NULL UNIQUE,
  awarded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS certificates_user_idx ON public.certificates (user_id);

-- 4. Enrollments (course progress tracking)
CREATE TABLE IF NOT EXISTS public.enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  progress NUMERIC(5,2) NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  UNIQUE (user_id, course_id)
);
CREATE INDEX IF NOT EXISTS enrollments_user_idx ON public.enrollments (user_id);
CREATE INDEX IF NOT EXISTS enrollments_course_idx ON public.enrollments (course_id);

-- 5. RLS
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;

-- projects: owner full access, HR full access
DROP POLICY IF EXISTS "Users manage own projects" ON public.projects;
CREATE POLICY "Users manage own projects" ON public.projects
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "HR manages projects" ON public.projects;
CREATE POLICY "HR manages projects" ON public.projects
  FOR ALL TO authenticated USING (public.is_hr()) WITH CHECK (public.is_hr());

-- certificates: owner reads own, HR manages all
DROP POLICY IF EXISTS "Users read own certificates" ON public.certificates;
CREATE POLICY "Users read own certificates" ON public.certificates
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "HR manages certificates" ON public.certificates;
CREATE POLICY "HR manages certificates" ON public.certificates
  FOR ALL TO authenticated USING (public.is_hr()) WITH CHECK (public.is_hr());

-- enrollments: owner read + enroll self, HR manages all
DROP POLICY IF EXISTS "Users read own enrollments" ON public.enrollments;
CREATE POLICY "Users read own enrollments" ON public.enrollments
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can enroll self" ON public.enrollments;
CREATE POLICY "Users can enroll self" ON public.enrollments
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users update own enrollments" ON public.enrollments;
CREATE POLICY "Users update own enrollments" ON public.enrollments
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "HR manages enrollments" ON public.enrollments;
CREATE POLICY "HR manages enrollments" ON public.enrollments
  FOR ALL TO authenticated USING (public.is_hr()) WITH CHECK (public.is_hr());

-- profiles: HR can update any profile (CRM management). Own-update policy
-- already exists; column-level safety is enforced by the app whitelist.
DROP POLICY IF EXISTS "HR can update profiles" ON public.profiles;
CREATE POLICY "HR can update profiles" ON public.profiles
  FOR UPDATE TO authenticated USING (public.is_hr()) WITH CHECK (public.is_hr());
