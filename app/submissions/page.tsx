import { redirect } from "next/navigation";

import { MySubmissions } from "@/components/intern/MySubmissions";
import { listMyAllSubmissions } from "@/lib/supabase/courses";
import { getUserRole } from "@/lib/supabase/roles";

/** Intern submissions inbox: own repo links + HR status/feedback in one place. */
export default async function InternSubmissionsPage() {
  if ((await getUserRole()) === "hr") redirect("/admin/submissions");
  const rows = await listMyAllSubmissions();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="t-kicker text-xs font-semibold tracking-[0.14em] uppercase">
          Intern portal
        </p>
        <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl">
          My Submissions
        </h1>
        <p className="t-muted max-w-xl text-sm leading-6">
          Every assignment you submitted — HR approvals and change requests land
          here with feedback.
        </p>
      </div>
      <MySubmissions initial={rows} />
    </div>
  );
}
