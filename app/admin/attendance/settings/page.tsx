import { RulesPanel } from "@/components/admin/attendance/RulesPanel";
import { getAttendanceSettings } from "@/lib/supabase/attendance";

export default async function AdminRulesPage() {
  const settings = await getAttendanceSettings();
  return <RulesPanel settings={settings} />;
}