-- LearnHub one-time fix: HR writes blocked ("Database blocked this action",
-- approve/reject does nothing, punch stays stuck).
--
-- Root cause: the HR login opens via the email allowlist in the app, but
-- profiles.role in the database is still 'intern', so SQL is_hr() is false
-- and RLS rejects every HR write. The app's auto-repair also fails because
-- the self-write policies below are missing in this database.
--
-- PERMANENT fix, run once: Supabase Dashboard → SQL Editor → New query →
-- paste this whole file → Run. Then refresh /admin — the amber banner
-- disappears on its own and never comes back.
--
-- 1) Missing self-write policies (this is why auto-repair failed)
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- 2) Make owners HR permanently (shows role = 'hr' in Table Editor)
UPDATE public.profiles SET role = 'hr' WHERE email IN ('harshsavaliya@gmail.com','uttamlikhiya@gmail.com');

-- 3) Backfill profiles for auth users created before the trigger existed
-- (missing row = punch / leave / regularization all fail on foreign key)
INSERT INTO public.profiles (id, email, full_name, role)
SELECT au.id, au.email,
  COALESCE(au.raw_user_meta_data->>'name', au.raw_user_meta_data->>'full_name'),
  'intern'
FROM auth.users au
LEFT JOIN public.profiles p ON p.id = au.id
WHERE p.id IS NULL;

-- 4) Ensure the auto-create trigger exists for all future signups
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
