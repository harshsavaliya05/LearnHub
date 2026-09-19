import { RegularizePanel } from "@/components/intern/attendance/RegularizePanel";
import { AttHeader } from "@/components/intern/attendance/AttHeader";
import { getMyRegularizations } from "@/lib/supabase/attendance";

export default async function RegularizePage() {
  const requests = await getMyRegularizations();
  return (
    <div className="flex flex-col gap-6">
      <AttHeader
        kicker="Attendance"
        title="Regularize Attendance"
        sub="Missed your punch or cut-off? Request here and HR will approve it."
      />
      <RegularizePanel requests={requests} />
    </div>
  );
}