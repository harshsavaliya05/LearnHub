import { SubmissionsInbox } from "@/components/admin/SubmissionsInbox";
import { listAssignmentSubmissions } from "@/lib/supabase/courses";

/** HR assignment inbox: review intern repo submissions. */
export default async function AdminSubmissionsPage() {
  const rows = await listAssignmentSubmissions();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="t-kicker text-xs font-semibold tracking-[0.14em] uppercase">
          Review queue
        </p>
        <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">
          Assignment Submissions
        </h1>
        <p className="t-muted max-w-xl text-sm leading-6">
          Interns submit finished work as a GitHub repo link — open it here, leave feedback,
          approve or ask for changes.
        </p>
      </div>
      <SubmissionsInbox initial={rows} />
    </div>
  );
}
