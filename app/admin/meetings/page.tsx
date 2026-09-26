import { MeetingsManager } from "@/components/meetings/MeetingsManager";
import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { listMeetings } from "@/lib/supabase/meetings";

/** HR console: schedule video meetings for interns. */
export default async function AdminMeetingsPage() {
  const rows = await listMeetings(100);

  return (
    <div className="flex flex-col gap-6">
      <AttHeader
        kicker="Connect"
        title="Meetings"
        sub="Schedule a video call — interns join from their Meetings page."
      />
      <MeetingsManager initial={rows} />
    </div>
  );
}
