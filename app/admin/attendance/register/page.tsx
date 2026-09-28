import { Suspense } from "react";

import { AttendanceSkeleton } from "@/components/admin/attendance/AttendanceSkeleton";
import { MonthlyRegister } from "@/components/admin/attendance/MonthlyRegister";
import { getAdminMonth } from "@/lib/supabase/attendance";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string; m?: string }>;
}) {
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;

  const sp = await searchParams;
  let year = Number.parseInt(sp.y ?? "", 10);
  let month = Number.parseInt(sp.m ?? "", 10);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    year < 2000 ||
    year > curYear ||
    (year === curYear && month > curMonth)
  ) {
    year = curYear;
    month = curMonth;
  }

  return (
    <Suspense fallback={<AttendanceSkeleton />}>
      <RegisterData year={year} month={month} />
    </Suspense>
  );
}

async function RegisterData({ year, month }: { year: number; month: number }) {
  const data = await getAdminMonth(year, month);

  return (
    <MonthlyRegister
      interns={data.interns}
      logs={data.logs}
      leaves={data.leaves}
      settings={data.settings}
      holidays={data.holidays}
      weeklyOff={data.weeklyOff}
      year={year}
      month={month}
    />
  );
}
