"use server";

import { revalidatePath } from "next/cache";

import { isHr } from "./roles";
import { createClient, getServerUser } from "./server";

export type Meeting = {
  id: string;
  title: string;
  room: string;
  meet_url: string | null;
  scheduled_at: string;
  created_by: string | null;
  created_at: string;
};

export type ActionResult = { ok: true } | { ok: false; message: string };

function meetingError(message: string): string {
  console.error(`[learnhub] meeting write failed: ${message}`);
  if (/row-level security|policy/i.test(message)) {
    return "Database blocked this action. Run lib/supabase/meetings.sql in Supabase SQL Editor.";
  }
  if (/relation .* does not exist|Could not find the table/i.test(message)) {
    return "Meetings table missing. Run lib/supabase/meetings.sql in Supabase SQL Editor.";
  }
  return "Something went wrong. Please try again.";
}

function slugify(title: string): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "meeting";
  const rand = Math.random().toString(36).slice(2, 8);
  return `learnhub-${base}-${rand}`;
}

/** Upcoming + recent meetings for everyone (interns + HR). */
export async function listMeetings(limit = 30): Promise<Meeting[]> {
  const me = await getServerUser();
  if (!me) return [];
  const supabase = await createClient();
  const n = Math.max(1, Math.min(100, Math.floor(limit) || 30));
  const { data } = await supabase
    .from("meetings")
    .select("id,title,room,meet_url,scheduled_at,created_by,created_at")
    .order("scheduled_at", { ascending: true })
    .limit(n);
  return (data ?? []) as Meeting[];
}

/** One meeting by room slug (for the call page). */
export async function getMeetingByRoom(room: string): Promise<Meeting | null> {
  const me = await getServerUser();
  if (!me) return null;
  const clean = room.trim().slice(0, 120);
  if (!clean) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("meetings")
    .select("id,title,room,meet_url,scheduled_at,created_by,created_at")
    .eq("room", clean)
    .maybeSingle();
  return (data ?? null) as Meeting | null;
}

/** HR schedules a meeting with its Google Meet link. */
export async function createMeeting(input: {
  title: string;
  scheduledAt: string;
  meetUrl: string;
}): Promise<ActionResult> {
  if (!(await isHr())) return { ok: false, message: "Only HR admins can do this." };
  const title = input.title.trim().slice(0, 120);
  if (!title) return { ok: false, message: "Meeting title is required." };
  const when = new Date(input.scheduledAt);
  if (Number.isNaN(+when)) return { ok: false, message: "Pick a date and time." };
  const meetUrl = input.meetUrl.trim().slice(0, 500);
  if (!/^https:\/\/meet\.google\.com\/[a-z0-9-]+(\?.*)?$/i.test(meetUrl)) {
    return { ok: false, message: "Paste a valid Google Meet link (https://meet.google.com/xxx-xxxx-xxx)." };
  }
  const me = await getServerUser();
  const supabase = await createClient();
  const { error } = await supabase.from("meetings").insert({
    title,
    room: slugify(title),
    meet_url: meetUrl,
    scheduled_at: when.toISOString(),
    created_by: me?.id ?? null,
  });
  if (error) return { ok: false, message: meetingError(error.message) };
  revalidatePath("/meetings");
  revalidatePath("/admin/meetings");
  return { ok: true };
}

/** HR attaches (or fixes) the Google Meet link on an existing meeting. */
export async function updateMeetingUrl(input: {
  id: string;
  meetUrl: string;
}): Promise<ActionResult> {
  if (!(await isHr())) return { ok: false, message: "Only HR admins can do this." };
  const meetUrl = input.meetUrl.trim().slice(0, 500);
  if (!/^https:\/\/meet\.google\.com\/[a-z0-9-]+(\?.*)?$/i.test(meetUrl)) {
    return { ok: false, message: "Paste a valid Google Meet link (https://meet.google.com/xxx-xxxx-xxx)." };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("meetings")
    .update({ meet_url: meetUrl })
    .eq("id", input.id);
  if (error) return { ok: false, message: meetingError(error.message) };
  revalidatePath("/meetings");
  revalidatePath("/admin/meetings");
  return { ok: true };
}

/** HR removes a meeting. */
export async function deleteMeeting(id: string): Promise<ActionResult> {
  if (!(await isHr())) return { ok: false, message: "Only HR admins can do this." };
  const supabase = await createClient();
  const { error } = await supabase.from("meetings").delete().eq("id", id);
  if (error) return { ok: false, message: meetingError(error.message) };
  revalidatePath("/meetings");
  revalidatePath("/admin/meetings");
  return { ok: true };
}
