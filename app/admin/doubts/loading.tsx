export default function AdminDoubtsLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-label="Loading doubt inbox">
      <div className="flex items-center justify-between gap-3">
        <div className="h-8 w-44 rounded-md t-active" />
        <div className="h-6 w-32 rounded-full t-active" />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-xl border t-border t-card p-4">
              <div className="h-4 w-3/4 rounded t-active" />
              <div className="mt-2 h-3 w-full rounded t-active" />
            </div>
          ))}
        </div>
        <div className="rounded-xl border t-border t-card p-5">
          <div className="h-5 w-1/2 rounded t-active" />
          <div className="mt-4 h-40 rounded-xl t-active" />
          <div className="mt-3 h-12 rounded-xl t-active" />
        </div>
      </div>
    </div>
  );
}
