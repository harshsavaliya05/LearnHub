-- LearnHub Attendance system (Supabase PostgreSQL)
-- Run this in Supabase SQL Editor (project linked via .env.local), after schema.sql.
--
-- Tables: attendance_logs, leave_requests, attendance_settings
-- Roles: 'hr' (manage all) vs 'intern' (own punches + leave requests).
-- Late cutoff = start_time (09:00) + late_grace_minutes (15) => 09:15.
-- status is auto-derived in the app layer (attendance.ts), not by trigger.

-- 1. Attendance logs (one row per user per date)
CREATE TABLE IF NOT EXISTS public.attendance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  check_in_time TIMESTAMPTZ,
  check_out_time TIMESTAMPTZ,
  total_minutes INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'present'
    CHECK (status IN ('present', 'late', 'half_day', 'absent', 'leave')),
  work_notes TEXT,
  rating TEXT CHECK (rating IN ('productive', 'normal', 'blocked')),
  is_regularized BOOLEAN NOT NULL DEFAULT FALSE,
  regularize_reason TEXT,
  is_auto_checkout BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, date)
);

-- 2. Leave requests (intern applies, HR approves / cancels)
CREATE TABLE IF NOT EXISTS public.leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL CHECK (leave_type IN ('casual', 'sick', 'academic', 'other')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES public.profiles(id),
  review_comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Attendance rules (singleton — HR editable)
CREATE TABLE IF NOT EXISTS public.attendance_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  start_time TIME NOT NULL DEFAULT '09:00:00',
  late_grace_minutes INT NOT NULL DEFAULT 15,
  min_half_day_hours NUMERIC(3,1) NOT NULL DEFAULT 4.5,
  min_full_day_hours NUMERIC(3,1) NOT NULL DEFAULT 8.0,
  auto_checkout_time TIME NOT NULL DEFAULT '18:30:00',
  break_start TIME NOT NULL DEFAULT '13:00:00',
  break_end TIME NOT NULL DEFAULT '14:00:00',
  weekly_off_weekday INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.attendance_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Indexes
CREATE INDEX IF NOT EXISTS attendance_logs_user_date_idx ON public.attendance_logs (user_id, date);
CREATE INDEX IF NOT EXISTS attendance_logs_date_status_idx ON public.attendance_logs (date, status);
CREATE INDEX IF NOT EXISTS leave_requests_user_idx ON public.leave_requests (user_id);
CREATE INDEX IF NOT EXISTS leave_requests_status_idx ON public.leave_requests (status);

-- 4. Festival holidays (office closed — no absent, no punch)
CREATE TABLE IF NOT EXISTS public.holidays (
  date DATE NOT NULL PRIMARY KEY,
  title TEXT NOT NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;

-- Everyone signed in can see the holiday calendar.
DROP POLICY IF EXISTS "Signed-in users read holidays" ON public.holidays;
CREATE POLICY "Signed-in users read holidays" ON public.holidays
  FOR SELECT TO authenticated USING (true);

-- Only HR can add / remove holidays.
DROP POLICY IF EXISTS "HR manage holidays" ON public.holidays;
CREATE POLICY "HR manage holidays" ON public.holidays
  FOR ALL TO authenticated USING (public.is_hr()) WITH CHECK (public.is_hr());

-- RLS
ALTER TABLE public.attendance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_settings ENABLE ROW LEVEL SECURITY;

-- attendance_logs: interns read their own rows, HR reads everything.
-- (Never USING(true): punch times, notes and ratings are private.)
DROP POLICY IF EXISTS "Authenticated users can read attendance" ON public.attendance_logs;
DROP POLICY IF EXISTS "Own attendance readable, HR reads all" ON public.attendance_logs;
CREATE POLICY "Own attendance readable, HR reads all" ON public.attendance_logs
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.is_hr());

-- Intern punch-in: insert own log
DROP POLICY IF EXISTS "Interns can punch in" ON public.attendance_logs;
CREATE POLICY "Interns can punch in" ON public.attendance_logs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Intern punch-out / EOD notes: update own log
DROP POLICY IF EXISTS "Interns can update own attendance" ON public.attendance_logs;
CREATE POLICY "Interns can update own attendance" ON public.attendance_logs
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Intern can delete own log (self-undo same day)
DROP POLICY IF EXISTS "Interns can delete own attendance" ON public.attendance_logs;
CREATE POLICY "Interns can delete own attendance" ON public.attendance_logs
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- HR manages everything (override, fix, manual entries)
DROP POLICY IF EXISTS "HR can manage attendance" ON public.attendance_logs;
CREATE POLICY "HR can manage attendance" ON public.attendance_logs
  FOR ALL TO authenticated USING (public.is_hr()) WITH CHECK (public.is_hr());

-- leave_requests: read own + HR reads all
DROP POLICY IF EXISTS "Users read own leave" ON public.leave_requests;
CREATE POLICY "Users read own leave" ON public.leave_requests
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.is_hr());

-- Intern applies leave (own)
DROP POLICY IF EXISTS "Interns can apply leave" ON public.leave_requests;
CREATE POLICY "Interns can apply leave" ON public.leave_requests
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Intern can cancel own pending leave
DROP POLICY IF EXISTS "Interns can cancel own leave" ON public.leave_requests;
CREATE POLICY "Interns can cancel own leave" ON public.leave_requests
  FOR DELETE TO authenticated USING (auth.uid() = user_id AND status = 'pending');

-- HR approves / rejects / comments
DROP POLICY IF EXISTS "HR reviews leave" ON public.leave_requests;
CREATE POLICY "HR reviews leave" ON public.leave_requests
  FOR UPDATE TO authenticated USING (public.is_hr()) WITH CHECK (public.is_hr());

-- attendance_settings: read for all authenticated
DROP POLICY IF EXISTS "Authenticated users can read settings" ON public.attendance_settings;
CREATE POLICY "Authenticated users can read settings" ON public.attendance_settings
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "HR can update settings" ON public.attendance_settings;
CREATE POLICY "HR can update settings" ON public.attendance_settings
  FOR UPDATE TO authenticated USING (public.is_hr()) WITH CHECK (public.is_hr());

-- Migrations for existing databases (safe to re-run)
ALTER TABLE public.attendance_settings ADD COLUMN IF NOT EXISTS auto_checkout_time TIME NOT NULL DEFAULT '18:30:00';
ALTER TABLE public.attendance_logs ADD COLUMN IF NOT EXISTS is_auto_checkout BOOLEAN NOT NULL DEFAULT FALSE;
-- Lunch break window: punch timer pauses, punch in/out both blocked inside it.
ALTER TABLE public.attendance_settings ADD COLUMN IF NOT EXISTS break_start TIME NOT NULL DEFAULT '13:00:00';
ALTER TABLE public.attendance_settings ADD COLUMN IF NOT EXISTS break_end TIME NOT NULL DEFAULT '14:00:00';
-- Weekly off: 0=Sunday … 6=Saturday. HR changes it from Settings.
ALTER TABLE public.attendance_settings ADD COLUMN IF NOT EXISTS weekly_off_weekday INT NOT NULL DEFAULT 0;
-- Day-level GitHub repo link: intern pushes day work to a repo, pastes the
-- link in Daily Tasks. Punch-out is blocked until it is set.
ALTER TABLE public.attendance_logs ADD COLUMN IF NOT EXISTS repo_url TEXT;