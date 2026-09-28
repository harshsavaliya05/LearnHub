-- LearnHub 1:1 doubts: an intern opens a thread (optionally linked to a
-- topic) and HR replies. Run once in Supabase SQL Editor
-- (same project as .env.local).
--
-- Status flow: open (waiting on HR) -> answered (HR replied) -> open again
-- when the intern follows up; either side can close the thread.

-- 1. Threads (one row per doubt; topic link is optional context).
CREATE TABLE IF NOT EXISTS public.doubt_conversations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  intern_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic_id TEXT,
  course_slug TEXT,
  topic_title TEXT,
  subject TEXT NOT NULL DEFAULT 'General doubt',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered', 'closed')),
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS doubt_conversations_intern_idx
  ON public.doubt_conversations (intern_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS doubt_conversations_last_idx
  ON public.doubt_conversations (last_message_at DESC);

-- 2. Messages (is_read flips when the other side opens the thread).
CREATE TABLE IF NOT EXISTS public.doubt_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES public.doubt_conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS doubt_messages_conversation_idx
  ON public.doubt_messages (conversation_id, created_at ASC);

-- ---------- RLS ----------
ALTER TABLE public.doubt_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doubt_messages ENABLE ROW LEVEL SECURITY;

-- Threads: the owner reads; HR reads everything.
DROP POLICY IF EXISTS "Owner or HR reads threads" ON public.doubt_conversations;
CREATE POLICY "Owner or HR reads threads" ON public.doubt_conversations
  FOR SELECT USING (auth.uid() = intern_id OR public.is_hr());

-- Threads: interns open their own threads.
DROP POLICY IF EXISTS "Intern opens own thread" ON public.doubt_conversations;
CREATE POLICY "Intern opens own thread" ON public.doubt_conversations
  FOR INSERT WITH CHECK (auth.uid() = intern_id);

-- Threads: owner or HR updates (status, close/reopen).
DROP POLICY IF EXISTS "Owner or HR updates threads" ON public.doubt_conversations;
CREATE POLICY "Owner or HR updates threads" ON public.doubt_conversations
  FOR UPDATE USING (auth.uid() = intern_id OR public.is_hr());

-- Messages: visible to the thread owner and HR.
DROP POLICY IF EXISTS "Thread members read messages" ON public.doubt_messages;
CREATE POLICY "Thread members read messages" ON public.doubt_messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.doubt_conversations c
      WHERE c.id = doubt_messages.conversation_id
        AND (c.intern_id = auth.uid() OR public.is_hr())
    )
  );

-- Messages: the owner or HR sends (sender must be self).
DROP POLICY IF EXISTS "Thread members send messages" ON public.doubt_messages;
CREATE POLICY "Thread members send messages" ON public.doubt_messages
  FOR INSERT WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.doubt_conversations c
      WHERE c.id = doubt_messages.conversation_id
        AND (c.intern_id = auth.uid() OR public.is_hr())
    )
  );

-- Messages: the other side marks read (owner or HR). WITH CHECK mirrors
-- USING so rows can't be moved across conversations on update.
DROP POLICY IF EXISTS "Thread members mark read" ON public.doubt_messages;
CREATE POLICY "Thread members mark read" ON public.doubt_messages
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.doubt_conversations c
      WHERE c.id = doubt_messages.conversation_id
        AND (c.intern_id = auth.uid() OR public.is_hr())
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.doubt_conversations c
      WHERE c.id = doubt_messages.conversation_id
        AND (c.intern_id = auth.uid() OR public.is_hr())
    )
  );

-- ---------- Realtime: UPDATE/DELETE events need full replica identity ----------
ALTER TABLE public.doubt_conversations REPLICA IDENTITY FULL;
ALTER TABLE public.doubt_messages REPLICA IDENTITY FULL;

-- ---------- Realtime: replies land instantly on both screens ----------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'doubt_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.doubt_messages;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'doubt_conversations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.doubt_conversations;
  END IF;
END $$;
