import type { Assignment } from "@/lib/supabase/courses";

/** Read-only code-assignment viewer: brief + starter code + references. */
export function AssignmentSection({ assignments }: { assignments: Assignment[] }) {
  if (assignments.length === 0) {
    return <p className="text-sm text-[#6e7681]">No code assignments for this topic yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {assignments.map((a) => (
        <div key={a.id} className="rounded-lg border border-[#21262d] bg-[#161b22] p-4">
          <p className="text-sm font-bold text-[#f0f6fc]">{a.title}</p>
          <p className="mt-1 text-sm leading-6 whitespace-pre-wrap text-[#8b949e]">
            {a.description}
          </p>
          {a.starter_code ? (
            <pre className="mt-3 overflow-x-auto rounded-lg bg-[#0d1117] p-4 font-mono text-[13px] leading-6 text-[#c9d1d9]">
              {a.starter_code}
            </pre>
          ) : null}
          {a.reference_links ? (
            <p className="mt-2 font-mono text-xs leading-5 break-all text-[#58a6ff]">
              {a.reference_links}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
