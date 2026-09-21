import { Suspense } from "react";

import { AttendanceSkeleton } from "@/components/admin/attendance/AttendanceSkeleton";
import { RegularizeQueue } from "@/components/admin/attendance/RegularizeQueue";
import { getPendingRegularizations } from "@/lib/supabase/attendance";

export default async function AdminRegularizePage() {
  return (
    <Suspense fallback={<AttendanceSkeleton />}>
      <RegularizeData />
    </Suspense>
  );
}

async function RegularizeData() {
  const requests = await getPendingRegularizations();
  return <RegularizeQueue requests={requests} />;
}