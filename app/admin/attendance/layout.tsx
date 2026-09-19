import type { ReactNode } from "react";

import { AttendanceTabs } from "@/components/attendance/AttendanceTabs";

export default async function AdminAttendanceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <AttendanceTabs admin />
      {children}
    </div>
  );
}