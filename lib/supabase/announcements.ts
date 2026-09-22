"use server";

import { revalidatePath } from "next/cache";

import { isHr } from "./roles";
import { createClient, getServerUser } from "./server";

export type AnnouncementKind = "text" | "voice";

export type Announcement = {
  id: string;
  created_by: string;
  author_name: string;
  kind: AnnouncementKind;
  label: string;
  body: string | null;
  audio_path: string | null;
  duration_secs: number;
  created_at: string;
};

export type ActionResult = { ok: true } | { ok: false; message: string };

const ANNOUNCEMENT_BUCKET = "announcement-audio";
const MAX_BODY = 2000;
const MAX_LABEL = 24;

function cleanLabel(raw: string | undefined, kind: AnnouncementKind): string {
  const fallback = kind === "voice" ? "VOICE NOTE" : "NOTICE";
  const v = (raw ?? "").trim().toUpperCase().slice(0, MAX_LABEL);
  return v || fallback;
}

async function requireHrUser() {
  const me = await getServerUser();
  if (!me) return { error: "Sign in first." as const, me: null };
  if (!(await isHr())) return { error: "Only HR admins can publish." as const, me: null };
  return { error: null, me };
}

/** Newest-first feed for HR + interns (RLS: every signed-in user reads). */
export async function listAnnouncements(): Promise<Announcement[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("announcements")
    .select("id,created_by,author_name,kind,label,body,audio_path,duration_secs,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  return (data ?? []) as Announcement[];
}

/** HR publishes a text broadcast to all interns. */
export async function publishTextAnnouncement(
  body: string,
  label?: string,
): Promise<ActionResult> {
  const { error, me } = await requireHrUser();
  if (error || !me) return { ok: false, message: error ?? "Sign in first." };
  const clean = body.trim().slice(0, MAX_BODY);
  if (!clean) return { ok: false, message: "Write something first." };

  const supabase = await createClient();
  const { error: insertError } = await supabase.from("announcements").insert({
    created_by: me.id,
    author_name: me.name || me.email?.split("@")[0] || "HR",
    kind: "text",
    label: cleanLabel(label, "text"),
    body: clean,
  });
  if (insertError) {
    console.error(`[learnhub] announcement publish failed: ${insertError.message}`);
    return { ok: false, message: "Could not publish. Try again." };
  }
  revalidatePath("/admin/announcements");
  revalidatePath("/announcements");
  return { ok: true };
}

/**
 * HR publishes a voice note. Audio is uploaded straight from the browser to
 * the private bucket (RLS: HR-only) — this action only writes the DB row.
 */
export async function publishVoiceAnnouncement(input: {
  audioPath: string;
  durationSecs: number;
  label?: string;
}): Promise<ActionResult> {
  const { error, me } = await requireHrUser();
  if (error || !me) return { ok: false, message: error ?? "Sign in first." };
  const path = input.audioPath.trim();
  if (!path) return { ok: false, message: "Audio upload failed. Record again." };
  const duration = Math.max(1, Math.min(600, Math.round(input.durationSecs || 0)));

  const supabase = await createClient();
  const { error: insertError } = await supabase.from("announcements").insert({
    created_by: me.id,
    author_name: me.name || me.email?.split("@")[0] || "HR",
    kind: "voice",
    label: cleanLabel(input.label, "voice"),
    audio_path: path,
    duration_secs: duration,
  });
  if (insertError) {
    console.error(`[learnhub] voice announcement publish failed: ${insertError.message}`);
    return { ok: false, message: "Could not publish. Try again." };
  }
  revalidatePath("/admin/announcements");
  revalidatePath("/announcements");
  return { ok: true };
}

/** HR removes a broadcast (audio file cleaned up best-effort). */
export async function deleteAnnouncement(id: string): Promise<ActionResult> {
  const { error, me } = await requireHrUser();
  if (error || !me) return { ok: false, message: error ?? "Sign in first." };
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("announcements")
    .select("audio_path")
    .eq("id", id)
    .maybeSingle();
  const { error: delError } = await supabase.from("announcements").delete().eq("id", id);
  if (delError) {
    console.error(`[learnhub] announcement delete failed: ${delError.message}`);
    return { ok: false, message: "Could not delete. Try again." };
  }
  const path = (row as { audio_path?: string | null } | null)?.audio_path;
  if (path) {
    const { error: storageError } = await supabase.storage
      .from(ANNOUNCEMENT_BUCKET)
      .remove([path]);
    if (storageError) {
      console.error(`[learnhub] announcement audio cleanup failed: ${storageError.message}`);
    }
  }
  revalidatePath("/admin/announcements");
  revalidatePath("/announcements");
  return { ok: true };
}

/** Short-lived private link so interns can stream a voice note. */
export async function getAnnouncementAudioUrl(
  audioPath: string,
): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const me = await getServerUser();
  if (!me) return { ok: false, message: "Sign in first." };
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(ANNOUNCEMENT_BUCKET)
    .createSignedUrl(audioPath, 3600);
  if (error || !data) {
    console.error(`[learnhub] announcement audio url failed: ${error?.message ?? "No URL"}`);
    return { ok: false, message: "Audio unavailable." };
  }
  return { ok: true, url: data.signedUrl };
}
