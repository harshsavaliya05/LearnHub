import type { Assignment } from "@/lib/supabase/courses";

/** Read-only code-assignment viewer: brief + starter code + references. */
export function AssignmentSection({ assignments }: { assignments: Assignment[] }) {
  if (assignments.length === 0) {
    return <p className="t-faint text-sm">No code assignments for this topic yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {assignments.map((a) => (
        <div key={a.id} className="t-card rounded-lg border t-border-muted p-4">
          <p className="t-text text-sm font-bold">{a.title}</p>
          <p className="t-muted mt-1 text-sm leading-6 whitespace-pre-wrap">
            {a.description}
          </p>
          {a.starter_code ? (
            <pre className="mt-3 overflow-x-auto rounded-lg bg-[#0d1117] p-4 font-mono text-[13px] leading-6 text-[#c9d1d9]">
              {a.starter_code}
            </pre>
          ) : null}
          {a.reference_links ? (
            <p className="t-accent mt-2 font-mono text-xs leading-5 break-all">
              {a.reference_links}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
