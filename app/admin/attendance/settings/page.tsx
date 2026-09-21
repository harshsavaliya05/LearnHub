import { Suspense } from "react";

import { AttendanceSkeleton } from "@/components/admin/attendance/AttendanceSkeleton";
import { RulesPanel } from "@/components/admin/attendance/RulesPanel";
import { getAttendanceSettings } from "@/lib/supabase/attendance";

export default async function AdminRulesPage() {
  return (
    <Suspense fallback={<AttendanceSkeleton />}>
      <RulesData />
    </Suspense>
  );
}

async function RulesData() {
  const settings = await getAttendanceSettings();
  return <RulesPanel settings={settings} />;
}