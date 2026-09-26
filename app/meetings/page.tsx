import { InternMeetings } from "@/components/meetings/InternMeetings";
import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { listMeetings } from "@/lib/supabase/meetings";

/** Intern meetings inbox: upcoming video calls with one-click join. */
export default async function MeetingsPage() {
  const rows = await listMeetings();

  return (
    <div className="flex flex-col gap-6">
      <AttHeader
        kicker="Connect"
        title="Meetings"
        sub="HR schedules video calls here — join from this page when it is time."
      />
      <InternMeetings initial={rows} />
    </div>
  );
}
