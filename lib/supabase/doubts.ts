"use server";

import { revalidatePath } from "next/cache";

import { isHr } from "./roles";
import { createClient, getServerUser } from "./server";

export type DoubtStatus = "open" | "answered" | "closed";

export type Conversation = {
  id: string;
  intern_id: string;
  intern_name: string;
  topic_id: string | null;
  course_slug: string | null;
  topic_title: string | null;
  subject: string;
  status: DoubtStatus;
  unread: number;
  last_body: string | null;
  last_message_at: string;
  created_at: string;
};

export type DoubtMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  is_read: boolean;
  created_at: string;
};

export type ActionResult = { ok: true; id?: string } | { ok: false; message: string };

const MAX_BODY = 2000;
const MAX_SUBJECT = 120;

type ConvoRow = {
  id: string;
  intern_id: string;
  topic_id: string | null;
  course_slug: string | null;
  topic_title: string | null;
  subject: string;
  status: DoubtStatus;
  last_message_at: string;
  created_at: string;
};

/** Attach intern names + unread counts + last-message preview to threads. */
async function hydrate(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: ConvoRow[],
  meId: string,
): Promise<Conversation[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);

  const uniqueInterns = [...new Set(rows.map((r) => r.intern_id))];
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id,full_name,email")
    .in("id", uniqueInterns);
  const nameById = new Map(
    ((profiles ?? []) as Array<{ id: string; full_name: string | null; email: string | null }>).map(
      (p) => [p.id, p.full_name || (p.email ? p.email.split("@")[0] : null) || "Intern"],
    ),
  );

  const { data: msgs } = await supabase
    .from("doubt_messages")
    .select("conversation_id,body,sender_id,is_read,created_at")
    .in("conversation_id", ids)
    .order("created_at", { ascending: false })
    .limit(150);
  const msgList = (msgs ?? []) as Array<{
    conversation_id: string;
    body: string;
    sender_id: string;
    is_read: boolean;
  }>;
  const lastByConvo = new Map<string, string>();
  const unreadByConvo = new Map<string, number>();
  for (const m of msgList) {
    if (!lastByConvo.has(m.conversation_id)) lastByConvo.set(m.conversation_id, m.body);
    if (!m.is_read && m.sender_id !== meId) {
      unreadByConvo.set(m.conversation_id, (unreadByConvo.get(m.conversation_id) ?? 0) + 1);
    }
  }
  return rows.map((r) => ({
    id: r.id,
    intern_id: r.intern_id,
    intern_name: nameById.get(r.intern_id) ?? "Intern",
    topic_id: r.topic_id,
    course_slug: r.course_slug,
    topic_title: r.topic_title,
    subject: r.subject,
    status: r.status,
    unread: unreadByConvo.get(r.id) ?? 0,
    last_body: lastByConvo.get(r.id) ?? null,
    last_message_at: r.last_message_at,
    created_at: r.created_at,
  }));
}

/** Own threads for the signed-in intern (newest activity first). */
export async function listMyConversations(): Promise<Conversation[]> {
  const me = await getServerUser();
  if (!me) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("doubt_conversations")
    .select("id,intern_id,topic_id,course_slug,topic_title,subject,status,last_message_at,created_at")
    .eq("intern_id", me.id)
    .order("last_message_at", { ascending: false })
    .limit(100);
  return hydrate(supabase, (data ?? []) as ConvoRow[], me.id);
}

/** Every thread for HR (filterable by status). */
export async function listAllConversations(status?: DoubtStatus): Promise<Conversation[]> {
  if (!(await isHr())) return [];
  const me = await getServerUser();
  const supabase = await createClient();
  let query = supabase
    .from("doubt_conversations")
    .select("id,intern_id,topic_id,course_slug,topic_title,subject,status,last_message_at,created_at")
    .order("last_message_at", { ascending: false })
    .limit(200);
  if (status) query = query.eq("status", status);
  const { data } = await query;
  return hydrate(supabase, (data ?? []) as ConvoRow[], me?.id ?? "");
}

/** Intern opens a thread with the first message (reuses an open one for the same topic). */
export async function askDoubt(input: {
  subject: string;
  body: string;
  topicId?: string;
  courseSlug?: string;
  topicTitle?: string;
}): Promise<ActionResult> {
  const me = await getServerUser();
  if (!me) return { ok: false, message: "Sign in first." };
  if (await isHr()) return { ok: false, message: "HR replies from the admin inbox." };
  const body = input.body.trim().slice(0, MAX_BODY);
  if (!body) return { ok: false, message: "Write your doubt first." };
  const subject = input.subject.trim().slice(0, MAX_SUBJECT) || "General doubt";

  const supabase = await createClient();
  // One open thread per topic: follow-ups join it instead of forking.
  let convoId: string | null = null;
  if (input.topicId) {
    const { data: existing } = await supabase
      .from("doubt_conversations")
      .select("id")
      .eq("intern_id", me.id)
      .eq("topic_id", input.topicId)
      .neq("status", "closed")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    convoId = (existing as { id?: string } | null)?.id ?? null;
  }
  if (!convoId) {
    const { data: created, error } = await supabase
      .from("doubt_conversations")
      .insert({
        intern_id: me.id,
        topic_id: input.topicId || null,
        course_slug: input.courseSlug || null,
        topic_title: input.topicTitle || null,
        subject,
      })
      .select("id")
      .single();
    if (error || !created) return { ok: false, message: "Could not open the thread. Try again." };
    convoId = (created as { id: string }).id;
  }
  const { error: msgError } = await supabase.from("doubt_messages").insert({
    conversation_id: convoId,
    sender_id: me.id,
    body,
  });
  if (msgError) return { ok: false, message: "Could not send. Try again." };
  await supabase
    .from("doubt_conversations")
    .update({ last_message_at: new Date().toISOString(), status: "open" })
    .eq("id", convoId);
  revalidatePath("/doubts");
  revalidatePath("/admin/doubts");
  return { ok: true, id: convoId };
}

/** Messages of one thread (owner or HR only — RLS enforces). */
export async function listMessages(conversationId: string): Promise<DoubtMessage[]> {
  const me = await getServerUser();
  if (!me) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("doubt_messages")
    .select("id,conversation_id,sender_id,body,is_read,created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(500);
  return (data ?? []) as DoubtMessage[];
}

/** Reply inside a thread. HR replies mark it answered; intern replies reopen it. */
export async function sendMessage(conversationId: string, rawBody: string): Promise<ActionResult> {
  const me = await getServerUser();
  if (!me) return { ok: false, message: "Sign in first." };
  const body = rawBody.trim().slice(0, MAX_BODY);
  if (!body) return { ok: false, message: "Write a message first." };
  const supabase = await createClient();
  const { data: convo } = await supabase
    .from("doubt_conversations")
    .select("id,intern_id,status")
    .eq("id", conversationId)
    .maybeSingle();
  const thread = convo as { id: string; intern_id: string; status: DoubtStatus } | null;
  if (!thread) return { ok: false, message: "Thread not found." };
  const hr = await isHr();
  if (!hr && thread.intern_id !== me.id) return { ok: false, message: "Not allowed." };
  if (thread.status === "closed") return { ok: false, message: "This thread is closed." };

  const { error } = await supabase.from("doubt_messages").insert({
    conversation_id: conversationId,
    sender_id: me.id,
    body,
  });
  if (error) return { ok: false, message: "Could not send. Try again." };
  await supabase
    .from("doubt_conversations")
    .update({
      last_message_at: new Date().toISOString(),
      status: hr ? "answered" : "open",
    })
    .eq("id", conversationId);
  revalidatePath("/doubts");
  revalidatePath("/admin/doubts");
  return { ok: true };
}

/** Opening a thread marks the other side's messages read. */
export async function markThreadRead(conversationId: string): Promise<void> {
  const me = await getServerUser();
  if (!me) return;
  const supabase = await createClient();
  await supabase
    .from("doubt_messages")
    .update({ is_read: true })
    .eq("conversation_id", conversationId)
    .neq("sender_id", me.id)
    .eq("is_read", false);
}

/**
 * Owner or HR closes a thread. Closed is terminal: a closed chat stays
 * readable but can never be reopened (a fresh doubt opens a new thread).
 */
export async function setThreadStatus(
  conversationId: string,
  status: DoubtStatus,
): Promise<ActionResult> {
  const me = await getServerUser();
  if (!me) return { ok: false, message: "Sign in first." };
  const hr = await isHr();
  const supabase = await createClient();
  const { data: convo } = await supabase
    .from("doubt_conversations")
    .select("intern_id,status")
    .eq("id", conversationId)
    .maybeSingle();
  const current = convo as { intern_id?: string; status?: DoubtStatus } | null;
  if (!current?.intern_id) return { ok: false, message: "Thread not found." };
  if (!hr && current.intern_id !== me.id) return { ok: false, message: "Not allowed." };
  if (current.status === "closed") {
    return { ok: false, message: "This chat is closed. Open a new doubt to continue." };
  }
  if (status !== "closed") return { ok: false, message: "Only closing is allowed." };
  const { error } = await supabase
    .from("doubt_conversations")
    .update({ status: "closed" })
    .eq("id", conversationId);
  if (error) return { ok: false, message: "Could not update. Try again." };
  revalidatePath("/doubts");
  revalidatePath("/admin/doubts");
  return { ok: true };
}

/** Sidebar badge: unread messages sent by the other side in visible threads. */
export async function getMyUnreadCount(): Promise<number> {
  const me = await getServerUser();
  if (!me) return 0;
  const supabase = await createClient();
  const hr = await isHr();

  let convoIds: string[] = [];
  if (!hr) {
    const { data } = await supabase.from("doubt_conversations").select("id").eq("intern_id", me.id);
    convoIds = ((data ?? []) as Array<{ id: string }>).map((r) => r.id);
  }
  let query = supabase
    .from("doubt_messages")
    .select("id", { count: "exact", head: true })
    .neq("sender_id", me.id)
    .eq("is_read", false);
  if (!hr) {
    if (convoIds.length === 0) return 0;
    query = query.in("conversation_id", convoIds);
  }
  const { count } = await query;
  return count ?? 0;
}
