import { MonthlyRegister } from "@/components/admin/attendance/MonthlyRegister";
import { getAdminMonth } from "@/lib/supabase/attendance";

export default async function RegisterPage() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const data = await getAdminMonth(year, month);

  return (
    <MonthlyRegister
      interns={data.interns}
      logs={data.logs}
      leaves={data.leaves}
      settings={data.settings}
      year={year}
      month={month}
    />
  );
}