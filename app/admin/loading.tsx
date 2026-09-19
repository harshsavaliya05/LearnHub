/**
 * Instant navigation feedback for `/admin/*`: pulsing Primer cards render
 * the moment a sidebar link is clicked, while the server prepares the page.
 */
export default function AdminLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-label="Loading">
      <div className="flex flex-col gap-2">
        <div className="h-3 w-32 rounded bg-[#21262d]" />
        <div className="h-8 w-56 rounded-md bg-[#21262d]" />
        <div className="h-4 w-80 max-w-full rounded bg-[#21262d]" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-[#30363d] bg-[#161b22] p-5">
            <div className="h-10 w-10 rounded-lg bg-[#21262d]" />
            <div className="mt-3 h-5 w-2/3 rounded bg-[#21262d]" />
            <div className="mt-2 h-4 w-full rounded bg-[#21262d]" />
            <div className="mt-1 h-4 w-4/5 rounded bg-[#21262d]" />
          </div>
        ))}
      </div>
    </div>
  );
}
