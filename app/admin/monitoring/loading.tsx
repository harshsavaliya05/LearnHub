export default function AdminMonitoringLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-label="Loading monitoring">
      <div className="flex items-center justify-between gap-3">
        <div className="h-8 w-48 rounded-md t-active" />
        <div className="h-6 w-24 rounded-full t-active" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-xl border t-border t-card p-4">
            <div className="h-10 w-2/3 rounded t-active" />
            <div className="mt-3 h-3 w-full rounded t-active" />
            <div className="mt-3 h-9 w-full rounded-lg t-active" />
          </div>
        ))}
      </div>
    </div>
  );
}
