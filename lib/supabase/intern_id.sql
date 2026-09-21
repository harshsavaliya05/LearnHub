-- LearnHub letter-based Intern IDs (Supabase PostgreSQL)
-- Run this in Supabase SQL Editor AFTER schema.sql / hr_role_fix.sql /
-- profiles_crm.sql. Safe to re-run (backfill only touches NULL employee_id).
--
-- Logic: GitHub username's first A-Z letter (uppercase) + per-letter sequence:
--   harshsavaliya05 -> H0001, next 'h' intern -> H0002, 's' intern -> S0001.
-- Fallback letter 'X' when no A-Z char exists. HR accounts get NO id.

-- 1. Per-letter counters
CREATE TABLE IF NOT EXISTS public.intern_id_counters (
  letter TEXT PRIMARY KEY CHECK (letter ~ '^[A-Z]$'),
  last_seq INT NOT NULL DEFAULT 0
);
ALTER TABLE public.intern_id_counters ENABLE ROW LEVEL SECURITY;
-- No policies: direct access denied, SECURITY DEFINER function bypasses RLS.

-- 2. Letter derivation: first A-Z in username, else email, else 'X'
CREATE OR REPLACE FUNCTION public.intern_id_letter(p_username TEXT, p_email TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v TEXT;
BEGIN
  v := substring(upper(coalesce(p_username, '')) from '[A-Z]');
  IF v IS NULL OR v = '' THEN
    v := substring(upper(coalesce(p_email, '')) from '[A-Z]');
  END IF;
  IF v IS NULL OR v = '' THEN
    v := 'X';
  END IF;
  RETURN v;
END;
$$;

-- 3. Atomic generator: H0001, H0002, ... (concurrent-safe, no duplicates)
CREATE OR REPLACE FUNCTION public.next_intern_id(p_letter TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_letter TEXT := upper(substr(coalesce(p_letter, 'X'), 1, 1));
  v_seq INT;
BEGIN
  IF v_letter !~ '^[A-Z]$' THEN
    v_letter := 'X';
  END IF;
  INSERT INTO public.intern_id_counters (letter, last_seq)
  VALUES (v_letter, 1)
  ON CONFLICT (letter) DO UPDATE SET last_seq = intern_id_counters.last_seq + 1
  RETURNING last_seq INTO v_seq;
  RETURN v_letter || lpad(v_seq::TEXT, 4, '0');
END;
$$;

GRANT EXECUTE ON FUNCTION public.intern_id_letter(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.next_intern_id(TEXT) TO authenticated;

-- 4. Signup trigger: assign ID + GitHub cache on every new profile row
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_username TEXT := NEW.raw_user_meta_data->>'user_name';
  v_letter TEXT := public.intern_id_letter(v_username, NEW.email);
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, role,
    github_username, github_id, github_url, employee_id)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name'),
    NEW.raw_user_meta_data->>'avatar_url',
    'intern',
    v_username,
    CASE WHEN NEW.raw_user_meta_data->>'provider_id' IS NOT NULL
      THEN NEW.raw_user_meta_data->>'provider_id' END,
    CASE WHEN v_username IS NOT NULL THEN 'https://github.com/' || v_username END,
    public.next_intern_id(v_letter)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. Backfill existing interns (creation order = fair sequence)
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT id, github_username, email
    FROM public.profiles
    WHERE role = 'intern' AND employee_id IS NULL
    ORDER BY created_at NULLS LAST, id
  LOOP
    UPDATE public.profiles
    SET employee_id = public.next_intern_id(public.intern_id_letter(r.github_username, r.email))
    WHERE id = r.id;
  END LOOP;
END
$$;

-- 6. HR accounts get NO intern id (runs after backfill, re-run safe)
UPDATE public.profiles SET employee_id = NULL WHERE role = 'hr' AND employee_id IS NOT NULL;

-- 7. Uniqueness (NULLs never collide in Postgres)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_employee_id_unique'
  ) THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_employee_id_unique UNIQUE (employee_id);
  END IF;
END
$$;
