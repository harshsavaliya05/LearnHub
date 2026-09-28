import { Suspense } from "react";

import { AttendanceSkeleton } from "@/components/admin/attendance/AttendanceSkeleton";
import { LiveBoard } from "@/components/admin/attendance/LiveBoard";
import { getAdminLiveBoard } from "@/lib/supabase/attendance";

export default async function AdminAttendancePage() {
  return (
    <Suspense fallback={<AttendanceSkeleton />}>
      <LiveBoardData />
    </Suspense>
  );
}

async function LiveBoardData() {
  const board = await getAdminLiveBoard();

  return (
    <div className="flex flex-col gap-6">
      {board.errors.length > 0 ? (
        <section className="rounded-2xl border border-[rgba(248,81,73,0.5)] bg-[rgba(248,81,73,0.12)] p-5">
          <p className="t-text text-sm font-extrabold">Live Board data failed to load</p>
          <ul className="t-muted mt-2 list-disc space-y-1 pl-5 text-xs leading-5">
            {board.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          <p className="t-muted mt-3 text-xs leading-5">
            Fix: run <span className="font-mono font-bold">lib/supabase/schema.sql</span>, then{" "}
            <span className="font-mono font-bold">lib/supabase/attendance.sql</span>, then{" "}
            <span className="font-mono font-bold">lib/supabase/rls_patch.sql</span> in the Supabase
            SQL Editor and refresh.
          </p>
        </section>
      ) : null}
      {board.errors.length === 0 && board.interns.length === 0 ? (
        <section className="rounded-2xl border border-[rgba(210,153,34,0.5)] bg-[rgba(210,153,34,0.10)] p-5">
          <p className="t-text text-sm font-extrabold">No interns on the roster yet</p>
          <p className="t-muted mt-2 text-xs leading-5">
            Nobody with the intern role found. New signups become interns automatically — older
            accounts may need their profile role set to intern in the Supabase profiles table.
          </p>
        </section>
      ) : null}
      <LiveBoard
        interns={board.interns}
        todayLogs={board.todayLogs}
        todayLeaves={board.todayLeaves}
        settings={board.settings}
        closed={board.closed}
      />
    </div>
  );
}