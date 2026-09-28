-- LearnHub security hardening: close privilege-escalation and tampering
-- paths the base policies leave open. Run once in Supabase SQL Editor
-- (same project as .env.local). Safe to re-run.
--
-- 1. profiles: "Users update own profile" lets ANY intern UPDATE their own
--    row with no column restriction — so an intern could set role='hr'
--    (or status/department/employee_id) via direct API and become HR.
--    This trigger resets HR-managed columns for non-HR changers.
-- 2. doubt_messages: the "mark read" UPDATE policy has no WITH CHECK, so a
--    thread member could rewrite the other side's message text. This
--    trigger locks everything except read-receipt fields for non-HR.

-- ---------- 1. profiles: HR-managed columns are HR-only ----------
CREATE OR REPLACE FUNCTION public.protect_profile_privileged()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- SQL-editor backfills (no app session) and real HR users may change all.
  IF public.is_hr() OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    -- New signups are always interns; HR promotion happens via update by HR.
    NEW.role := 'intern';
    NEW.status := COALESCE(NEW.status, 'active');
    NEW.department := NULL;
    NEW.batch := NULL;
    NEW.mentor := NULL;
    NEW.designation := NULL;
    NEW.assigned_hr := NULL;
    NEW.employee_id := NULL;
    RETURN NEW;
  END IF;
  -- UPDATE: privileged columns snap back to their stored values.
  -- employee_id / github identity lock after first assignment (the app
  -- assigns them on first login); everything else HR-managed is frozen.
  NEW.role := OLD.role;
  NEW.status := OLD.status;
  NEW.department := OLD.department;
  NEW.batch := OLD.batch;
  NEW.mentor := OLD.mentor;
  NEW.designation := OLD.designation;
  NEW.assigned_hr := OLD.assigned_hr;
  IF OLD.employee_id IS NOT NULL THEN
    NEW.employee_id := OLD.employee_id;
  END IF;
  IF OLD.github_username IS NOT NULL THEN
    NEW.github_username := OLD.github_username;
    NEW.github_url := OLD.github_url;
  END IF;
  IF OLD.github_id IS NOT NULL THEN
    NEW.github_id := OLD.github_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_privileged ON public.profiles;
CREATE TRIGGER protect_profile_privileged
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged();

-- ---------- 2. doubt_messages: non-HR may only flip read receipts ----------
CREATE OR REPLACE FUNCTION public.protect_doubt_message_text()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_hr() OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  -- Keep authorship + content immutable; only read-state may change.
  NEW.sender_id := OLD.sender_id;
  NEW.conversation_id := OLD.conversation_id;
  NEW.message := OLD.message;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_doubt_message_text ON public.doubt_messages;
CREATE TRIGGER protect_doubt_message_text
  BEFORE UPDATE ON public.doubt_messages
  FOR EACH ROW EXECUTE FUNCTION public.protect_doubt_message_text();
