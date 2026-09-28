import { Suspense } from "react";

import { AttendanceSkeleton } from "@/components/admin/attendance/AttendanceSkeleton";
import { RulesPanel } from "@/components/admin/attendance/RulesPanel";
import { getAttendanceSettings, getHolidays } from "@/lib/supabase/attendance";

export default async function AdminRulesPage() {
  return (
    <Suspense fallback={<AttendanceSkeleton />}>
      <RulesData />
    </Suspense>
  );
}

async function RulesData() {
  const now = new Date();
  const from = `${now.getFullYear()}-01-01`;
  const to = `${now.getFullYear() + 1}-12-31`;
  const [settings, holidays] = await Promise.all([
    getAttendanceSettings(),
    getHolidays(from, to),
  ]);
  return <RulesPanel settings={settings} initialHolidays={holidays} />;
}